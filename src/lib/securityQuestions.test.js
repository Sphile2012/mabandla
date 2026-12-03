import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSecurityAnswer } from './securityQuestions.js';

describe('normalizeSecurityAnswer', () => {
  it('normalizes case, surrounding whitespace, repeated spaces, and Unicode forms', () => {
    assert.equal(normalizeSecurityAnswer('  First   PET  '), 'first pet');
    assert.equal(normalizeSecurityAnswer('cafe\u0301'), 'café');
  });
});
