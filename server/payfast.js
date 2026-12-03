import crypto from 'node:crypto';

export const pfEncode = (value) => encodeURIComponent(String(value ?? '').trim())
  .replace(/[!'()*~]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
  .replace(/%20/g, '+');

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
    // PayFast's PHP signature code treats the string "0" as empty.
    if (normalizedValue !== '' && normalizedValue !== '0') {
      pairs.push(`${key}=${pfEncode(normalizedValue)}`);
    }
  }

  if (passphrase !== null && passphrase !== undefined && passphrase !== '') {
    pairs.push(`passphrase=${pfEncode(passphrase)}`);
  }

  const parameterString = pairs.join('&');
  return crypto.createHash('md5').update(parameterString).digest('hex');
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

  const inputs = Object.entries(paymentData)
    .map(([name, value]) => `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`)
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>Redirecting to PayFast</title></head>
<body>
<p>Redirecting securely to PayFast...</p>
<form id="payfast-checkout" method="post" action="${escapeHtml(url.href)}">${inputs}</form>
<script>document.getElementById('payfast-checkout').submit();</script>
</body>
</html>`;
}
