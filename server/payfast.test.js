import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createMonthlySubscriptionFields,
  createPayfastCheckoutHtml,
  getPayfastCallbackUrls,
  generatePayfastCheckoutSignature,
  generatePayfastSignature,
  pfEncode,
} from './payfast.js';

describe('getPayfastCallbackUrls', () => {
  it('creates HTTPS browser return and server notification URLs', () => {
    assert.deepEqual(getPayfastCallbackUrls('https://www.princemath.co.za'), {
      return_url: 'https://www.princemath.co.za/PaymentSuccess',
      cancel_url: 'https://www.princemath.co.za/Pricing?payment=cancelled',
      notify_url: 'https://www.princemath.co.za/api/payfast-webhook',
    });
  });

  it('rejects non-HTTPS and non-origin app URLs', () => {
    assert.equal(getPayfastCallbackUrls('http://princemath.co.za'), null);
    assert.equal(getPayfastCallbackUrls('https://princemath.co.za/path'), null);
  });
});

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

  it('uses PayFast form encoding for spaces and reserved characters', () => {
    assert.equal(pfEncode(" !'()*~ + "), '%21%27%28%29%2A%7E+%2B');
  });

  it('preserves field order, includes zero values, and omits blank values', () => {
    const data = {
      merchant_id: '123456',
      merchant_key: 'keyABC',
      return_url: 'https://www.princemath.co.za/PaymentSuccess',
      cancel_url: 'https://www.princemath.co.za/Pricing',
      notify_url: 'https://www.princemath.co.za/api/payfast-webhook',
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

    assert.equal(generatePayfastSignature(data, 'test pass'), 'ba9ba9e078c36fe77569d3157d37dc4b');
    assert.notEqual(
      generatePayfastSignature({ second: 'two', first: 'one' }, null),
      generatePayfastSignature({ first: 'one', second: 'two' }, null),
    );
    assert.equal(
      generatePayfastSignature({ first: 'one', blank: '', second: 'two' }, null),
      generatePayfastSignature({ first: 'one', second: 'two' }, null),
    );
    assert.notEqual(
      generatePayfastSignature({ first: 'one', cycles: '0' }, null),
      generatePayfastSignature({ first: 'one' }, null),
    );
    assert.notEqual(
      generatePayfastSignature({ first: 'one' }, '0'),
      generatePayfastSignature({ first: 'one' }, null),
    );
    assert.equal(
      generatePayfastSignature({ first: 'one', signature: 'ignored' }, null),
      generatePayfastSignature({ first: 'one' }, null),
    );
  });

  it('matches PayFast SDK passphrase encoding for special characters', () => {
    assert.equal(generatePayfastSignature({
      merchant_id: '123456',
      cycles: '0',
      item_name: "Math !~'()*",
    }, "test !~'()* pass"), '0f7d5c045643c24f1c93c09a5b866ea3');
  });

  it('uses the documented checkout field order and appends the passphrase last', () => {
    const data = {
      cycles: '0',
      custom_str1: 'user123',
      merchant_key: 'keyABC',
      merchant_id: '123456',
    };
    const orderedData = {
      merchant_id: '123456',
      merchant_key: 'keyABC',
      custom_str1: 'user123',
      cycles: '0',
    };

    assert.equal(
      generatePayfastCheckoutSignature(data, 'test pass'),
      generatePayfastSignature(orderedData, 'test pass'),
    );
  });
});

describe('createPayfastCheckoutHtml', () => {
  it('creates a PayFast-only auto-submit form and escapes field values', () => {
    const html = createPayfastCheckoutHtml({
      item_name: 'Math & <Science>',
      signature: 'abc123',
    }, 'https://www.payfast.co.za/eng/process');

    assert.match(html, /action="https:\/\/www\.payfast\.co\.za\/eng\/process"/);
    assert.match(html, /target="_top" accept-charset="UTF-8"/);
    assert.match(html, /name="item_name" value="Math &amp; &lt;Science&gt;"/);
    assert.match(html, /name="signature" value="abc123"/);
    assert.match(html, /document\.getElementById\('payfast-checkout'\)\.submit\(\)/);
  });

  it('posts checkout fields in documented order with the signature last', () => {
    const html = createPayfastCheckoutHtml({
      cycles: '0',
      custom_str1: 'user123',
      merchant_key: 'keyABC',
      merchant_id: '123456',
      signature: 'abc123',
    }, 'https://sandbox.payfast.co.za/eng/process');

    const fieldPositions = [
      'name="merchant_id"',
      'name="merchant_key"',
      'name="custom_str1"',
      'name="cycles"',
      'name="signature"',
    ].map((field) => html.indexOf(field));

    assert.ok(fieldPositions.every((position) => position >= 0));
    assert.deepEqual(fieldPositions, [...fieldPositions].sort((a, b) => a - b));
  });

  it('rejects unsupported checkout fields', () => {
    assert.throws(
      () => createPayfastCheckoutHtml({ unknown_field: 'value' }, 'https://sandbox.payfast.co.za/eng/process'),
      /Unsupported PayFast payment field/,
    );
  });

  it('rejects non-PayFast checkout URLs', () => {
    assert.throws(
      () => createPayfastCheckoutHtml({}, 'https://attacker.example/eng/process'),
      /Invalid PayFast checkout URL/,
    );
  });
});
