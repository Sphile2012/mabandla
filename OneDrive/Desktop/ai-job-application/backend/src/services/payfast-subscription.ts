export interface SubscriptionSnapshot {
  status: string;
  subscriptionId: string | null;
  trialEndsAt: string | null;
  updatedAt: string | null;
}

export interface SubscriptionPaymentEvent {
  status: 'COMPLETE' | 'FAILED' | 'CANCELLED';
  subscriptionId: string | null;
  isTrialSetup: boolean;
  paymentCreatedAt: string;
  trialEndsAt: string | null;
  planId: string;
  accountType: string;
}

export interface SubscriptionUpdate {
  account_type?: string;
  subscription_plan: string;
  subscription_status: 'trialing' | 'active' | 'past_due' | 'cancelled';
  subscription_trial_started_at?: string;
  subscription_trial_ends_at: string | null;
  payfast_subscription_id: string;
  subscription_updated_at: string;
}

export function getSubscriptionUpdate(
  current: SubscriptionSnapshot,
  event: SubscriptionPaymentEvent,
  now: Date
): SubscriptionUpdate | null {
  const incomingId = event.subscriptionId;
  if (!incomingId) return null;

  if (event.status === 'COMPLETE') {
    if (current.subscriptionId && current.subscriptionId !== incomingId) {
      if (current.status === 'active' || current.status === 'trialing') return null;
      const paymentCreatedAt = Date.parse(event.paymentCreatedAt);
      const subscriptionUpdatedAt = current.updatedAt ? Date.parse(current.updatedAt) : 0;
      if (!Number.isFinite(paymentCreatedAt) || paymentCreatedAt <= subscriptionUpdatedAt) return null;
    }

    if (event.isTrialSetup) {
      if (!event.trialEndsAt || current.status === 'active' || current.status === 'past_due'
        || (current.status === 'cancelled' && current.subscriptionId === incomingId)) {
        return null;
      }
      return {
        subscription_plan: event.planId,
        subscription_status: 'trialing',
        subscription_trial_started_at: event.paymentCreatedAt,
        subscription_trial_ends_at: event.trialEndsAt,
        payfast_subscription_id: incomingId,
        subscription_updated_at: now.toISOString()
      };
    }

    if (current.status === 'cancelled' && current.subscriptionId === incomingId) {
      const paymentCreatedAt = Date.parse(event.paymentCreatedAt);
      const subscriptionUpdatedAt = current.updatedAt ? Date.parse(current.updatedAt) : 0;
      if (!Number.isFinite(paymentCreatedAt) || paymentCreatedAt <= subscriptionUpdatedAt) return null;
    }
    return {
      account_type: event.accountType,
      subscription_plan: event.planId,
      subscription_status: 'active',
      payfast_subscription_id: incomingId,
      subscription_trial_ends_at: null,
      subscription_updated_at: now.toISOString()
    };
  }

  if (current.subscriptionId !== incomingId) return null;
  if (current.status === 'cancelled') return null;
  return {
    account_type: 'free',
    subscription_plan: event.planId,
    subscription_status: event.status === 'FAILED' ? 'past_due' : 'cancelled',
    subscription_trial_ends_at: current.trialEndsAt,
    payfast_subscription_id: incomingId,
    subscription_updated_at: now.toISOString()
  };
}
