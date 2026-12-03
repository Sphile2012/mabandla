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
    const value = data[key];
    if (value !== '' && value !== undefined && value !== null) {
      pairs.push(`${key}=${pfEncode(value)}`);
    }
  }

  if (passphrase !== null && passphrase !== undefined && passphrase !== '') {
    pairs.push(`passphrase=${pfEncode(passphrase)}`);
  }

  const parameterString = pairs.join('&');
  return crypto.createHash('md5').update(parameterString).digest('hex');
}
