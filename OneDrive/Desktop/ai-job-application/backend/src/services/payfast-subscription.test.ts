import assert from 'node:assert/strict';
import test from 'node:test';
import { getSubscriptionUpdate, type SubscriptionPaymentEvent, type SubscriptionSnapshot } from './payfast-subscription.js';

const now = new Date('2026-12-06T02:00:00.000Z');
const trialEnd = '2026-12-09T02:00:00.000Z';

function snapshot(overrides: Partial<SubscriptionSnapshot> = {}): SubscriptionSnapshot {
  return {
    status: 'free',
    subscriptionId: null,
    trialEndsAt: null,
    updatedAt: null,
    ...overrides
  };
}

function event(overrides: Partial<SubscriptionPaymentEvent> = {}): SubscriptionPaymentEvent {
  return {
    status: 'COMPLETE',
    subscriptionId: 'sub-123',
    isTrialSetup: false,
    paymentCreatedAt: '2026-12-06T01:00:00.000Z',
    trialEndsAt: null,
    planId: 'starter',
    accountType: 'basic',
    ...overrides
  };
}

test('a repeated initial trial notification cannot downgrade an active subscription', () => {
  assert.equal(getSubscriptionUpdate(
    snapshot({ status: 'active', subscriptionId: 'sub-123' }),
    event({ isTrialSetup: true, trialEndsAt: trialEnd }),
    now
  ), null);
});

test('a successful recurring payment activates a current trial', () => {
  assert.deepEqual(getSubscriptionUpdate(
    snapshot({ status: 'trialing', subscriptionId: 'sub-123', trialEndsAt: trialEnd }),
    event(),
    now
  ), {
    account_type: 'basic',
    subscription_plan: 'starter',
    subscription_status: 'active',
    payfast_subscription_id: 'sub-123',
    subscription_trial_ends_at: null,
    subscription_updated_at: now.toISOString()
  });
});

test('a notification for an older subscription cannot replace a newer active subscription', () => {
  assert.equal(getSubscriptionUpdate(
    snapshot({
      status: 'active',
      subscriptionId: 'sub-new',
      updatedAt: '2026-12-06T01:30:00.000Z'
    }),
    event({ subscriptionId: 'sub-old', paymentCreatedAt: '2026-12-06T01:00:00.000Z' }),
    now
  ), null);
});

test('cancellation preserves remaining trial access and resets the account type', () => {
  assert.deepEqual(getSubscriptionUpdate(
    snapshot({ status: 'trialing', subscriptionId: 'sub-123', trialEndsAt: trialEnd }),
    event({ status: 'CANCELLED' }),
    now
  ), {
    account_type: 'free',
    subscription_plan: 'starter',
    subscription_status: 'cancelled',
    subscription_trial_ends_at: trialEnd,
    payfast_subscription_id: 'sub-123',
    subscription_updated_at: now.toISOString()
  });
});

test('a stale cancellation cannot change the current subscription', () => {
  assert.equal(getSubscriptionUpdate(
    snapshot({ status: 'active', subscriptionId: 'sub-new' }),
    event({ status: 'CANCELLED', subscriptionId: 'sub-old' }),
    now
  ), null);
});

test('a repeated cancellation does not rewrite an already-cancelled subscription', () => {
  assert.equal(getSubscriptionUpdate(
    snapshot({ status: 'cancelled', subscriptionId: 'sub-123', trialEndsAt: trialEnd }),
    event({ status: 'CANCELLED' }),
    now
  ), null);
});
