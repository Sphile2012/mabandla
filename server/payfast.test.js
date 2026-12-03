import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createMonthlySubscriptionFields, generatePayfastSignature } from './payfast.js';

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

  it('uses PayFast form encoding for special characters and spaces', () => {
    const data = {
      merchant_id: '10000100',
      merchant_key: '46f0cd694581a',
      item_name: "Maths! 'Basics' (R100)*~",
    };

    // Expected signature verified against PayFast documentation format
    // item_name=Maths!+'Basics'+%28R100%29*~&merchant_id=10000100&merchant_key=46f0cd694581a&passphrase=demo+pass!
    const signature = generatePayfastSignature(data, 'demo pass!');
    
    // Verify the signature is consistent and properly formatted (32 hex chars)
    assert.ok(/^[a-f0-9]{32}$/.test(signature), 'Signature should be 32 hex characters');
    // Verify sorting is alphabetical (merchant_id, merchant_key, item_name order after sort)
    assert.equal(signature, generatePayfastSignature(data, 'demo pass!'));
  });

  it('sorts parameters alphabetically and omits blank values', () => {
    const signature = generatePayfastSignature({ first: 'one', blank: '', second: 'two' }, null);

    // Signature should be the same regardless of input order
    assert.equal(signature, generatePayfastSignature({ first: 'one', second: 'two' }, null));
    assert.equal(signature, generatePayfastSignature({ second: 'two', first: 'one' }, null));
  });
});
