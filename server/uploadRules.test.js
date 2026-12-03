import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getUploadValidationError } from './uploadRules.js';

describe('notes upload validation', () => {
  it('accepts PDFs and supported photo formats as private lesson notes', () => {
    assert.equal(getUploadValidationError('notes', 'application/pdf', 'worked-example.PDF', 1024), null);
    assert.equal(getUploadValidationError('notes', 'image/jpeg', 'worked-example.JPG', 1024), null);
    assert.equal(getUploadValidationError('notes', 'image/png', 'worked-example.png', 1024), null);
    assert.equal(getUploadValidationError('notes', 'image/webp', 'worked-example.webp', 1024), null);
  });

  it('rejects MIME/extension mismatches and files over the notes limit', () => {
    assert.equal(
      getUploadValidationError('notes', 'image/jpeg', 'worked-example.pdf', 1024)?.status,
      415,
    );
    assert.equal(
      getUploadValidationError('notes', 'image/jpeg', 'worked-example.jpg', 20 * 1024 * 1024 + 1)?.status,
      413,
    );
  });
});
