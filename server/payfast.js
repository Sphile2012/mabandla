import crypto from 'node:crypto';

/**
 * PayFast encoding: trim, then replace spaces with plus signs.
 * PayFast expects spaces to be encoded as '+' not '%20'.
 */
export const pfEncode = (value) => {
  const trimmed = String(value ?? '').trim();
  // encodeURIComponent handles special chars, then we swap %20 for +
  return encodeURIComponent(trimmed).replace(/%20/g, '+');
};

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
  // PayFast requires fields in strict alphabetical order by key name
  const sortedKeys = Object.keys(data).sort();
  const pairs = [];
  
  for (const key of sortedKeys) {
    const value = data[key];
    // Skip empty, null, or undefined values
    if (value !== '' && value !== undefined && value !== null) {
      pairs.push(`${key}=${pfEncode(value)}`);
    }
  }

  // Add passphrase at the end (PayFast requirement for signature generation)
  // The passphrase must be included even if empty for signature validation
  if (passphrase !== null && passphrase !== undefined && passphrase !== '') {
    pairs.push(`passphrase=${pfEncode(passphrase)}`);
  }

  const parameterString = pairs.join('&');
  return crypto.createHash('md5').update(parameterString).digest('hex');
}
