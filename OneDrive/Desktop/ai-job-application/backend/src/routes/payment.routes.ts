import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { supabase } from '../lib/supabase.js';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../types/index.js';

const router = Router();

const plans = {
  starter: { name: 'Starter', amount: 29, accountType: 'basic' },
  career_plus: { name: 'Career Plus', amount: 59, accountType: 'premium' },
  premium_ai: { name: 'Premium AI', amount: 99, accountType: 'premium' }
} as const;

type PlanId = keyof typeof plans;

function isPlanId(value: unknown): value is PlanId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(plans, value);
}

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
    data: Object.entries(plans).map(([id, plan]) => ({
      id,
      name: plan.name,
      amount: plan.amount,
      currency: 'ZAR',
      interval: 'month'
    }))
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
      .select('id, user_id, plan_id, amount, status, provider_transaction_id')
      .eq('provider_reference', reference)
      .maybeSingle();
    if (paymentError) throw paymentError;
    if (!payment) throw new AppError(404, 'Payment reference not found.');

    const receivedAmount = Number(fields.amount_gross);
    if (!Number.isFinite(receivedAmount) || Math.abs(receivedAmount - Number(payment.amount)) >= 0.005) {
      throw new AppError(400, 'PayFast payment amount does not match the order.');
    }

    const status = fields.payment_status;
    const audit = {
      merchant_id: fields.merchant_id,
      payment_status: status || '',
      m_payment_id: reference,
      pf_payment_id: fields.pf_payment_id || '',
      amount_gross: fields.amount_gross || ''
    };

    if (status === 'COMPLETE') {
      if (payment.status !== 'complete') {
        const plan = plans[payment.plan_id as PlanId];
        const subscriptionId = fields.token || null;
        const { error: userError } = await supabase.from('users').update({
          account_type: plan.accountType,
          subscription_plan: payment.plan_id,
          subscription_status: 'active',
          payfast_subscription_id: subscriptionId,
          subscription_updated_at: new Date().toISOString()
        }).eq('id', payment.user_id);
        if (userError) throw userError;

        const { error: updateError } = await supabase.from('payments').update({
          status: 'complete',
          provider_transaction_id: fields.pf_payment_id || null,
          subscription_id: subscriptionId,
          raw_notification: audit
        }).eq('id', payment.id);
        if (updateError) throw updateError;
      }
    } else if (status === 'FAILED' || status === 'CANCELLED') {
      const { error: updateError } = await supabase.from('payments').update({
        status: status === 'FAILED' ? 'failed' : 'cancelled',
        provider_transaction_id: fields.pf_payment_id || null,
        raw_notification: audit
      }).eq('id', payment.id).neq('status', 'complete');
      if (updateError) throw updateError;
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
      .select('subscription_plan, subscription_status, subscription_updated_at')
      .eq('id', req.user!.id)
      .single();
    if (userError) throw userError;

    const { data: payments, error: paymentsError } = await supabase.from('payments')
      .select('id, plan_id, amount, currency, status, created_at')
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: false })
      .limit(10);
    if (paymentsError) throw paymentsError;
    res.json({ success: true, data: { subscription: user, payments: payments || [] } });
  } catch (error) {
    next(error);
  }
});

router.post('/checkout', async (req: AuthenticatedRequest, res, next) => {
  try {
    const planId = req.body?.planId;
    if (!isPlanId(planId)) throw new AppError(400, 'Choose a valid subscription plan.');
    const config = getPaymentConfiguration();
    const plan = plans[planId];
    const { data: user, error: userError } = await supabase.from('users')
      .select('full_name, email')
      .eq('id', req.user!.id)
      .single();
    if (userError) throw userError;

    const reference = randomUUID();
    const { error: insertError } = await supabase.from('payments').insert({
      provider_reference: reference,
      user_id: req.user!.id,
      plan_id: planId,
      amount: plan.amount,
      currency: 'ZAR',
      status: 'pending'
    });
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
      amount: plan.amount.toFixed(2),
      item_name: `Talentra ${plan.name}`,
      item_description: `${plan.name} monthly subscription`,
      custom_str1: planId,
      subscription_type: '1',
      recurring_amount: plan.amount.toFixed(2),
      frequency: '3',
      cycles: '0'
    };
    fields.signature = createSignature(fields, process.env.PAYFAST_PASSPHRASE || '');
    res.json({
      success: true,
      data: { url: checkoutUrl(), fields, testMode: payFastTestMode() }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
