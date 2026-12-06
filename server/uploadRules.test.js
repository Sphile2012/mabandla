import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getUploadValidationError } from './uploadRules.js';

describe('notes upload validation', () => {
  it('accepts PDFs and supported photo formats as private lesson notes', () => {
    assert.equal(getUploadValidationError('notes', 'application/pdf', 'worked-example.PDF', 1024), null);
    assert.equal(getUploadValidationError('notes', 'image/jpeg', 'worked-example.JPG', 1024), null);
    assert.equal(getUploadValidationError('notes', 'image/png', 'worked-example.png', 1024), null);
    assert.equal(getUploadValidationError('notes', 'image/webp', 'worked-example.webp', 1024), null);
    assert.equal(getUploadValidationError('notes', 'image/heic', 'phone-photo.HEIC', 1024), null);
    assert.equal(getUploadValidationError('notes', 'image/heif', 'phone-photo.heif', 1024), null);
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

describe('video upload validation', () => {
  it('accepts video formats supported by device recording and direct uploads', () => {
    assert.equal(getUploadValidationError('video', 'video/mp4', 'lesson.mp4', 1024), null);
    assert.equal(getUploadValidationError('video', 'video/mp4;codecs=avc1.42E01E', 'lesson.mp4', 1024), null);
    assert.equal(getUploadValidationError('video', 'video/webm', 'lesson.webm', 1024), null);
    assert.equal(getUploadValidationError('video', 'video/quicktime', 'lesson.mov', 1024), null);
  });

  it('rejects empty files and unsupported formats before issuing an upload URL', () => {
    assert.equal(getUploadValidationError('video', 'video/mp4', 'lesson.mp4', 0)?.status, 400);
    assert.equal(getUploadValidationError('video', 'video/x-msvideo', 'lesson.avi', 1024)?.status, 415);
  });
});

describe('profile photo upload validation', () => {
  it('accepts supported photos and rejects non-image formats', () => {
    assert.equal(getUploadValidationError('profilePhoto', 'image/jpeg', 'portrait.jpg', 1024), null);
    assert.equal(getUploadValidationError('profilePhoto', 'image/png', 'cover.png', 1024), null);
    assert.equal(getUploadValidationError('profilePhoto', 'application/pdf', 'cover.pdf', 1024)?.status, 415);
  });
});
