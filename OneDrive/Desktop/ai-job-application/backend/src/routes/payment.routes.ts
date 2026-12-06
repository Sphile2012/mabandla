import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { supabase } from '../lib/supabase.js';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { getSubscriptionUpdate } from '../services/payfast-subscription.js';
import type { AuthenticatedRequest } from '../types/index.js';

const router = Router();

const plans = {
  starter: { name: 'Starter', amount: 29, accountType: 'basic' },
  career_plus: { name: 'Career Plus', amount: 59, accountType: 'premium' },
  premium_ai: { name: 'Premium AI', amount: 99, accountType: 'premium' }
} as const;

type PlanId = keyof typeof plans;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function encodePayFastValue(value: string): string {
  return encodeURIComponent(value.trim())
    .replace(/[!'()*~]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

function createSignature(fields: Record<string, string>, passphrase: string): string {
  const data = Object.entries(fields)
    .filter(([key, value]) => key !== 'signature' && value !== '')
    .map(([key, value]) => `${key}=${encodePayFastValue(value)}`)
    .join('&');
  const signedData = passphrase
    ? `${data}${data ? '&' : ''}passphrase=${encodePayFastValue(passphrase)}`
    : data;
  return createHash('md5').update(signedData).digest('hex');
}

function payFastTestMode(): boolean {
  return process.env.PAYFAST_TEST_MODE !== 'false';
}

function checkoutUrl(): string {
  return payFastTestMode()
    ? 'https://sandbox.payfast.co.za/eng/process'
    : 'https://www.payfast.co.za/eng/process';
}

function validationUrl(): string {
  return payFastTestMode()
    ? 'https://sandbox.payfast.co.za/eng/query/validate'
    : 'https://www.payfast.co.za/eng/query/validate';
}

function getPaymentConfiguration() {
  const merchantId = process.env.PAYFAST_MERCHANT_ID;
  const merchantKey = process.env.PAYFAST_MERCHANT_KEY;
  const publicApiUrl = process.env.API_PUBLIC_URL;
  if (!merchantId || !merchantKey || !publicApiUrl) {
    throw new AppError(503, 'PayFast is not configured. Set merchant credentials and a public API URL on the server.');
  }
  let apiUrl: URL;
  try {
    apiUrl = new URL(publicApiUrl);
  } catch {
    throw new AppError(500, 'API_PUBLIC_URL must be an absolute HTTPS URL.');
  }
  if (apiUrl.protocol !== 'https:') throw new AppError(500, 'API_PUBLIC_URL must use HTTPS.');
  return { merchantId, merchantKey, apiUrl: apiUrl.origin };
}

function requireFormFields(value: unknown): Record<string, string> {
  if (!isRecord(value)) throw new AppError(400, 'Invalid PayFast notification.');
  const fields: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item !== 'string') throw new AppError(400, 'Invalid PayFast notification fields.');
    fields[key] = item;
  }
  return fields;
}

function validSignature(fields: Record<string, string>, passphrase: string): boolean {
  const provided = fields.signature;
  if (!provided || !/^[a-f0-9]{32}$/i.test(provided)) return false;
  const expected = createSignature(fields, passphrase);
  return timingSafeEqual(Buffer.from(provided, 'hex'), Buffer.from(expected, 'hex'));
}

async function validateWithPayFast(fields: Record<string, string>): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(validationUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields).toString(),
      signal: controller.signal
    });
    const responseText = await response.text();
    return response.ok && responseText.trim() === 'VALID';
  } finally {
    clearTimeout(timeout);
  }
}

router.get('/plans', (_req, res) => {
  res.json({
    success: true,
    data: [{
      id: 'starter',
      name: 'Talentra Job Seeker',
      amount: 29,
      currency: 'ZAR',
      interval: 'month',
      trialDays: 3
    }]
  });
});

router.post('/notify', async (req, res, next) => {
  try {
    const fields = requireFormFields(req.body);
    const passphrase = process.env.PAYFAST_PASSPHRASE || '';
    const { merchantId } = getPaymentConfiguration();
    if (!validSignature(fields, passphrase) || fields.merchant_id !== merchantId) {
      throw new AppError(400, 'PayFast notification signature is invalid.');
    }

    const isValid = await validateWithPayFast(fields);
    if (!isValid) throw new AppError(400, 'PayFast could not validate this notification.');

    const reference = fields.m_payment_id;
    if (!reference || !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(reference)) {
      throw new AppError(400, 'PayFast notification has an invalid payment reference.');
    }
    const { data: payment, error: paymentError } = await supabase.from('payments')
      .select('id, user_id, plan_id, amount, status, provider_transaction_id, subscription_id, is_trial, trial_ends_at, created_at')
      .eq('provider_reference', reference)
      .maybeSingle();
    if (paymentError) throw paymentError;
    if (!payment) throw new AppError(404, 'Payment reference not found.');

    const status = fields.payment_status;
    const receivedAmount = Number(fields.amount_gross);
    const plan = plans[payment.plan_id as PlanId];
    if (!plan) throw new AppError(400, 'PayFast notification has an invalid subscription plan.');
    const isTrialSetup = status === 'COMPLETE' && payment.is_trial && Math.abs(receivedAmount) < 0.005;
    const isTrialCancellation = status === 'CANCELLED' && payment.is_trial && Math.abs(receivedAmount) < 0.005;
    const isRecurringPayment = Math.abs(receivedAmount - plan.amount) < 0.005;
    const trialEndsAt = payment.trial_ends_at ? Date.parse(payment.trial_ends_at) : Number.NaN;
    if (!Number.isFinite(receivedAmount)
      || (!isTrialSetup && !isTrialCancellation && !isRecurringPayment
        && Math.abs(receivedAmount - Number(payment.amount)) >= 0.005)) {
      throw new AppError(400, 'PayFast payment amount does not match the order.');
    }
    if (isTrialSetup && (!fields.token || !Number.isFinite(trialEndsAt))) {
      throw new AppError(400, 'PayFast did not confirm a valid trial subscription.');
    }
    if (isTrialSetup && trialEndsAt <= Date.now()) {
      if (payment.status === 'pending') {
        const { error: expiredTrialError } = await supabase.from('payments').update({ status: 'cancelled' })
          .eq('id', payment.id)
          .eq('status', 'pending');
        if (expiredTrialError) throw expiredTrialError;
      }
      res.status(200).type('text/plain').send('OK');
      return;
    }

    if ((status === 'COMPLETE' || status === 'FAILED' || status === 'CANCELLED') && !fields.token && !payment.subscription_id) {
      throw new AppError(400, 'PayFast notification is missing the subscription token.');
    }

    if ((payment.status === 'failed' || payment.status === 'cancelled') && status === 'COMPLETE') {
      res.status(200).type('text/plain').send('OK');
      return;
    }

    const audit = {
      merchant_id: fields.merchant_id,
      payment_status: status || '',
      m_payment_id: reference,
      pf_payment_id: fields.pf_payment_id || '',
      amount_gross: fields.amount_gross || ''
    };

    if (status === 'COMPLETE' || status === 'FAILED' || status === 'CANCELLED') {
      const subscriptionId = fields.token || payment.subscription_id || null;
      const paymentUpdate = status === 'COMPLETE'
        ? {
            status: 'complete',
            provider_transaction_id: fields.pf_payment_id || null,
            subscription_id: subscriptionId,
            raw_notification: audit
          }
        : {
            ...(payment.status === 'complete' ? {} : { status: status === 'FAILED' ? 'failed' : 'cancelled' }),
            provider_transaction_id: fields.pf_payment_id || null,
            subscription_id: subscriptionId,
            raw_notification: audit
          };
      const { data: updatedPayment, error: updateError } = await supabase.from('payments').update(paymentUpdate)
        .eq('id', payment.id)
        .eq('status', payment.status)
        .select('id')
        .maybeSingle();
      if (updateError) throw updateError;
      if (!updatedPayment) throw new AppError(409, 'Payment changed while processing this PayFast notification.');

      const { data: user, error: userError } = await supabase.from('users')
        .select('subscription_status, payfast_subscription_id, subscription_trial_ends_at, subscription_updated_at')
        .eq('id', payment.user_id)
        .single();
      if (userError) throw userError;
      const now = new Date();
      const subscriptionUpdates = getSubscriptionUpdate({
        status: user.subscription_status,
        subscriptionId: user.payfast_subscription_id,
        trialEndsAt: user.subscription_trial_ends_at,
        updatedAt: user.subscription_updated_at
      }, {
        status,
        subscriptionId,
        isTrialSetup,
        paymentCreatedAt: payment.created_at,
        trialEndsAt: payment.trial_ends_at,
        planId: payment.plan_id,
        accountType: plan.accountType
      }, now);

      if (subscriptionUpdates) {
        let updateQuery = supabase.from('users').update(subscriptionUpdates)
          .eq('id', payment.user_id)
          .eq('subscription_status', user.subscription_status);
        updateQuery = user.payfast_subscription_id
          ? updateQuery.eq('payfast_subscription_id', user.payfast_subscription_id)
          : updateQuery.is('payfast_subscription_id', null);
        const { data: updatedUser, error: subscriptionError } = await updateQuery.select('id').maybeSingle();
        if (subscriptionError) throw subscriptionError;
        if (!updatedUser) throw new AppError(409, 'Subscription changed while processing this PayFast notification.');
      }
    }

    res.status(200).type('text/plain').send('OK');
  } catch (error) {
    next(error);
  }
});

router.use(authenticate);

router.get('/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { data: user, error: userError } = await supabase.from('users')
      .select('subscription_plan, subscription_status, subscription_updated_at, subscription_trial_started_at, subscription_trial_ends_at')
      .eq('id', req.user!.id)
      .single();
    if (userError) throw userError;

    let subscription = user;
    if (user.subscription_status === 'trialing'
      && user.subscription_trial_ends_at
      && Date.parse(user.subscription_trial_ends_at) <= Date.now()) {
      const { data: expiredUser, error: expireError } = await supabase.from('users').update({
        subscription_status: 'free',
        account_type: 'free',
        subscription_updated_at: new Date().toISOString()
      }).eq('id', req.user!.id)
        .eq('subscription_status', 'trialing')
        .eq('subscription_trial_ends_at', user.subscription_trial_ends_at)
        .select('subscription_plan, subscription_status, subscription_updated_at, subscription_trial_started_at, subscription_trial_ends_at')
        .maybeSingle();
      if (expireError) throw expireError;
      if (expiredUser) {
        subscription = expiredUser;
      } else {
        const { data: currentUser, error: currentUserError } = await supabase.from('users')
          .select('subscription_plan, subscription_status, subscription_updated_at, subscription_trial_started_at, subscription_trial_ends_at')
          .eq('id', req.user!.id)
          .single();
        if (currentUserError) throw currentUserError;
        subscription = currentUser;
      }
    }

    const { data: payments, error: paymentsError } = await supabase.from('payments')
      .select('id, plan_id, amount, currency, status, is_trial, created_at')
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: false })
      .limit(10);
    if (paymentsError) throw paymentsError;
    res.json({ success: true, data: { subscription, payments: payments || [] } });
  } catch (error) {
    next(error);
  }
});

router.post('/checkout', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (req.body?.planId !== 'starter') throw new AppError(400, 'Choose the R29 monthly job seeker plan.');
    if (req.body?.trialConsent !== true) {
      throw new AppError(400, 'Consent to the 3-day trial and recurring R29 monthly billing is required.');
    }
    const config = getPaymentConfiguration();
    const planId: PlanId = 'starter';
    const plan = plans[planId];
    const { data: user, error: userError } = await supabase.from('users')
      .select('full_name, email, subscription_status, subscription_trial_started_at, subscription_trial_ends_at')
      .eq('id', req.user!.id)
      .single();
    if (userError) throw userError;
    const currentTrialEnd = user.subscription_trial_ends_at ? Date.parse(user.subscription_trial_ends_at) : 0;
    if (user.subscription_status === 'active'
      || (['trialing', 'cancelled'].includes(user.subscription_status) && currentTrialEnd > Date.now())) {
      throw new AppError(409, 'You already have an active subscription or free trial.');
    }

    const pendingSince = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: pendingPayment, error: pendingError } = await supabase.from('payments')
      .select('id')
      .eq('user_id', req.user!.id)
      .eq('status', 'pending')
      .gt('created_at', pendingSince)
      .limit(1)
      .maybeSingle();
    if (pendingError) throw pendingError;
    if (pendingPayment) throw new AppError(409, 'A PayFast checkout is already pending. Complete or cancel it before starting another.');
    const { error: expirePendingError } = await supabase.from('payments').update({ status: 'cancelled' })
      .eq('user_id', req.user!.id)
      .eq('status', 'pending')
      .lte('created_at', pendingSince);
    if (expirePendingError) throw expirePendingError;

    const reference = randomUUID();
    const { data: completedPayment, error: completedPaymentError } = await supabase.from('payments')
      .select('id')
      .eq('user_id', req.user!.id)
      .eq('status', 'complete')
      .limit(1)
      .maybeSingle();
    if (completedPaymentError) throw completedPaymentError;
    const trialEligible = user.subscription_status === 'free'
      && !user.subscription_trial_started_at
      && !completedPayment;
    const trialEndsAt = trialEligible ? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) : null;
    const { error: insertError } = await supabase.from('payments').insert({
      provider_reference: reference,
      user_id: req.user!.id,
      plan_id: planId,
      amount: plan.amount,
      currency: 'ZAR',
      status: 'pending',
      is_trial: trialEligible,
      trial_ends_at: trialEndsAt?.toISOString() || null
    });
    if (insertError?.code === '23505') {
      throw new AppError(409, 'A PayFast checkout is already pending. Complete or cancel it before starting another.');
    }
    if (insertError) throw insertError;

    const [firstName, ...lastParts] = String(user.full_name || '').trim().split(/\s+/);
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const fields: Record<string, string> = {
      merchant_id: config.merchantId,
      merchant_key: config.merchantKey,
      return_url: `${frontendUrl}/pricing?payment=returned&reference=${reference}`,
      cancel_url: `${frontendUrl}/pricing?payment=cancelled&reference=${reference}`,
      notify_url: `${config.apiUrl}/api/payments/notify`,
      name_first: firstName || '',
      name_last: lastParts.join(' '),
      email_address: user.email,
      m_payment_id: reference,
      amount: trialEligible ? '0.00' : plan.amount.toFixed(2),
      item_name: `Talentra ${plan.name}`,
      item_description: trialEligible
        ? '3-day free trial, then R29 per month'
        : `${plan.name} monthly subscription`,
      custom_str1: planId,
      subscription_type: '1',
      recurring_amount: plan.amount.toFixed(2),
      frequency: '3',
      cycles: '0'
    };
    if (trialEndsAt) fields.billing_date = trialEndsAt.toISOString().slice(0, 10);
    fields.signature = createSignature(fields, process.env.PAYFAST_PASSPHRASE || '');
    res.json({
      success: true,
      data: { url: checkoutUrl(), fields, testMode: payFastTestMode(), trialDays: trialEligible ? 3 : 0 }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
