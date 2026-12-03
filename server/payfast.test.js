import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createMonthlySubscriptionFields, generatePayfastSignature, pfEncode } from './payfast.js';

describe('generatePayfastSignature', () => {
  it('orders recurring fields as required by PayFast', () => {
    assert.deepEqual(createMonthlySubscriptionFields('100.00', '2026-11-27'), {
      subscription_type: '1',
      billing_date: '2026-11-27',
      recurring_amount: '100.00',
      frequency: '3',
      cycles: '0',
    });
  });

  it('uses PHP form encoding for characters that encodeURIComponent leaves unescaped', () => {
    assert.equal(pfEncode(" !'()*~ + "), '%21%27%28%29%2A%7E+%2B');
  });

  it('preserves submitted form field order and omits blank values', () => {
    const data = {
      merchant_id: '123456',
      merchant_key: 'keyABC',
      return_url: 'https://princemath.co.za/PaymentSuccess',
      cancel_url: 'https://princemath.co.za/Pricing',
      notify_url: 'https://princemath.co.za/api/payfast-webhook',
      name_first: 'Student',
      name_last: 'User',
      email_address: 'student@example.com',
      m_payment_id: 'user123_1713261600000',
      amount: '100.00',
      item_name: 'Grade 10 Standard Subscription',
      item_description: 'Monthly subscription for Grade 10 Mathematics - Standard Plan',
      custom_str1: 'user123',
      custom_str2: 'Grade 10',
      custom_str3: 'Standard',
      subscription_type: '1',
      billing_date: '2026-04-17',
      recurring_amount: '100.00',
      frequency: '3',
      cycles: '0',
      optional: '',
    };

    assert.equal(generatePayfastSignature(data, 'test pass'), '0e4109f2204762431448c350affcfa8e');
    assert.notEqual(
      generatePayfastSignature({ second: 'two', first: 'one' }, null),
      generatePayfastSignature({ first: 'one', second: 'two' }, null),
    );
    assert.equal(
      generatePayfastSignature({ first: 'one', blank: '', second: 'two' }, null),
      generatePayfastSignature({ first: 'one', second: 'two' }, null),
    );
  });
});
