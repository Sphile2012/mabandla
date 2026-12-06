import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canWatchVideo, hasActiveAccess } from '../src/lib/access.js';

const future = '2099-01-01T00:00:00.000Z';

describe('lesson access by selected grade and plan', () => {
  it('recognizes active paid subscriptions even when no trial exists', () => {
    assert.equal(hasActiveAccess({
      subscription_active: true,
      subscription_tier: 'Standard',
      subscription_end_date: future,
    }), true);
    assert.equal(hasActiveAccess({
      subscription_active: true,
      subscription_tier: 'Standard',
      subscription_end_date: '2000-01-01T00:00:00.000Z',
    }), false);
  });

  it('requires teachers to have an active plan, while administrators bypass plan checks', () => {
    assert.equal(canWatchVideo({ role: 'teacher' }, { grade: 'Grade 10', tier: 'Standard' }), false);
    assert.equal(canWatchVideo({ role: 'admin' }, { grade: 'Grade 10', tier: 'Premium' }), true);
  });

  it('limits a trial to Standard lessons in the grade selected for the trial', () => {
    const trialUser = {
      role: 'student',
      grade: 'Grade 10',
      subscription_grade: 'Grade 10',
      trial_end_date: future,
    };

    assert.equal(canWatchVideo(trialUser, { grade: 'Grade 10', tier: 'Standard' }), true);
    assert.equal(canWatchVideo(trialUser, { grade: 'Grade 11', tier: 'Standard' }), false);
    assert.equal(canWatchVideo(trialUser, { grade: 'Grade 10', tier: 'Premium' }), false);
  });

  it('limits Standard subscriptions to Standard lessons in the purchased grade', () => {
    const standardUser = {
      role: 'student',
      subscription_active: true,
      subscription_tier: 'Standard',
      subscription_grade: 'Grade 11',
      subscription_end_date: future,
    };

    assert.equal(canWatchVideo(standardUser, { grade: 'Grade 11', tier: 'Standard' }), true);
    assert.equal(canWatchVideo(standardUser, { grade: 'Grade 11', tier: 'Premium' }), false);
    assert.equal(canWatchVideo(standardUser, { grade: 'Grade 10', tier: 'Standard' }), false);
  });

  it('limits Premium subscriptions to both tiers in the purchased grade', () => {
    const premiumUser = {
      role: 'student',
      subscription_active: true,
      subscription_tier: 'Premium',
      subscription_grade: 'Grade 12',
      subscription_end_date: future,
    };

    assert.equal(canWatchVideo(premiumUser, { grade: 'Grade 12', tier: 'Standard' }), true);
    assert.equal(canWatchVideo(premiumUser, { grade: 'Grade 12', tier: 'Premium' }), true);
    assert.equal(canWatchVideo(premiumUser, { grade: 'Grade 11', tier: 'Premium' }), false);
  });
});
