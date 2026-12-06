import { supabase } from '../lib/supabase.js';
import { AppError } from './errorHandler.js';

export async function assertApplicationSubscription(userId: string): Promise<void> {
  const { data: user, error } = await supabase.from('users')
    .select('subscription_status, subscription_trial_ends_at')
    .eq('id', userId)
    .single();
  if (error) throw new AppError(500, `Failed to verify subscription: ${error.message}`);

  const trialEnd = user.subscription_trial_ends_at ? Date.parse(user.subscription_trial_ends_at) : 0;
  const trialIsActive = ['trialing', 'cancelled'].includes(user.subscription_status) && trialEnd > Date.now();
  if (user.subscription_status !== 'active' && !trialIsActive) {
    throw new AppError(402, 'Start the 3-day free trial or subscribe to prepare and approve applications.', 'SUBSCRIPTION_REQUIRED');
  }
}
