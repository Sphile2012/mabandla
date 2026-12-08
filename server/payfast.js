import crypto from 'node:crypto';

export const pfEncode = (value) => encodeURIComponent(String(value ?? '').trim())
  .replace(/[!'()*~]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
  .replace(/%20/g, '+');

const PAYFAST_FIELD_ORDER = [
  'merchant_id',
  'merchant_key',
  'return_url',
  'cancel_url',
  'notify_url',
  'notify_method',
  'name_first',
  'name_last',
  'email_address',
  'cell_number',
  'm_payment_id',
  'amount',
  'item_name',
  'item_description',
  'custom_int1',
  'custom_int2',
  'custom_int3',
  'custom_int4',
  'custom_int5',
  'custom_str1',
  'custom_str2',
  'custom_str3',
  'custom_str4',
  'custom_str5',
  'email_confirmation',
  'confirmation_address',
  'currency',
  'payment_method',
  'subscription_type',
  'billing_date',
  'recurring_amount',
  'frequency',
  'cycles',
  'subscription_notify_email',
  'subscription_notify_webhook',
  'subscription_notify_buyer',
];

export function getPayfastCallbackUrls(appOrigin) {
  try {
    const url = new URL(appOrigin);
    if (
      url.protocol !== 'https:'
      || url.username
      || url.password
      || url.pathname !== '/'
      || url.search
      || url.hash
    ) {
      return null;
    }

    return {
      return_url: `${url.origin}/PaymentSuccess`,
      cancel_url: `${url.origin}/Pricing?payment=cancelled`,
      notify_url: `${url.origin}/api/payfast-webhook`,
    };
  } catch {
    return null;
  }
}

export function createMonthlySubscriptionFields(amount, billingDate) {
  return {
    subscription_type: '1',
    billing_date: billingDate,
    recurring_amount: amount,
    frequency: '3',
    cycles: '0',
  };
}

export function generatePayfastSignature(data, passphrase) {
  const pairs = [];

  for (const key of Object.keys(data)) {
    if (key === 'signature') continue;
    const value = data[key];
    const normalizedValue = String(value ?? '').trim();
    if (normalizedValue !== '') {
      pairs.push(`${key}=${pfEncode(normalizedValue)}`);
    }
  }

  const normalizedPassphrase = String(passphrase ?? '').trim();
  if (normalizedPassphrase !== '') {
    pairs.push(`passphrase=${pfEncode(normalizedPassphrase)}`);
  }

  const parameterString = pairs.join('&');
  return crypto.createHash('md5').update(parameterString).digest('hex');
}

export function generatePayfastCheckoutSignature(data, passphrase) {
  const orderedData = Object.fromEntries(
    PAYFAST_FIELD_ORDER
      .filter((key) => Object.prototype.hasOwnProperty.call(data, key))
      .map((key) => [key, data[key]]),
  );
  return generatePayfastSignature(orderedData, passphrase);
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
})[character]);

export function createPayfastCheckoutHtml(paymentData, paymentUrl) {
  const url = new URL(paymentUrl);
  if (
    url.protocol !== 'https:'
    || !['www.payfast.co.za', 'sandbox.payfast.co.za'].includes(url.hostname)
    || url.port
    || url.username
    || url.password
    || url.pathname !== '/eng/process'
    || url.search
    || url.hash
  ) {
    throw new Error('Invalid PayFast checkout URL.');
  }

  const unknownFields = Object.keys(paymentData).filter((key) => (
    key !== 'signature' && !PAYFAST_FIELD_ORDER.includes(key)
  ));
  if (unknownFields.length > 0) {
    throw new Error('Unsupported PayFast payment field.');
  }

  const orderedEntries = PAYFAST_FIELD_ORDER
    .filter((key) => Object.prototype.hasOwnProperty.call(paymentData, key))
    .map((key) => [key, paymentData[key]]);
  if (Object.prototype.hasOwnProperty.call(paymentData, 'signature')) {
    orderedEntries.push(['signature', paymentData.signature]);
  }

  const inputs = orderedEntries
    .map(([name, value]) => `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`)
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>Redirecting to PayFast</title></head>
<body>
<p>Redirecting securely to PayFast...</p>
<form id="payfast-checkout" method="post" target="_top" accept-charset="UTF-8" action="${escapeHtml(url.href)}">${inputs}</form>
<script>document.getElementById('payfast-checkout').submit();</script>
</body>
</html>`;
}
