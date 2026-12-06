import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowserReturnUrl, getSafeReturnUrl, withReturnUrl } from './returnUrl.js';

describe('getSafeReturnUrl', () => {
  it('preserves a valid in-app path, query, and hash', () => {
    assert.equal(getSafeReturnUrl('/VideoPlayer?id=lesson-1#notes'), '/VideoPlayer?id=lesson-1#notes');
  });

  it('rejects external, malformed, API, and authentication destinations', () => {
    for (const value of [
      'https://example.com',
      '//example.com',
      '/\\example.com',
      '/api/auth/me',
      '/Login',
      '/ResetPassword?token=secret',
    ]) {
      assert.equal(getSafeReturnUrl(value), null, value);
    }
  });
});

describe('withReturnUrl', () => {
  it('adds only a validated return destination', () => {
    assert.equal(withReturnUrl('/Login', '/Categories?grade=Grade%2010'), '/Login?return_url=%2FCategories%3Fgrade%3DGrade%252010');
    assert.equal(withReturnUrl('/Login', 'https://example.com'), '/Login');
  });
});

describe('getBrowserReturnUrl', () => {
  it('converts an absolute same-origin URL to a safe app path', () => {
    assert.equal(
      getBrowserReturnUrl('https://academy.example/Categories?grade=Grade%2010', 'https://academy.example'),
      '/Categories?grade=Grade%2010',
    );
    assert.equal(getBrowserReturnUrl('/Profile#photos', 'https://academy.example'), '/Profile#photos');
  });

  it('rejects external destinations', () => {
    assert.equal(getBrowserReturnUrl('https://attacker.example/Profile', 'https://academy.example'), null);
  });
});
