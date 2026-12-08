import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getSmtpConfig } from './smtpConfig.js';

describe('getSmtpConfig', () => {
  it('uses implicit TLS by default for port 465 and falls back to the SMTP user as sender', () => {
    assert.deepEqual(getSmtpConfig({
      SMTP_USER: 'mailer@example.com',
      SMTP_PASS: 'test-password',
    }), {
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      user: 'mailer@example.com',
      pass: 'test-password',
      from: 'mailer@example.com',
    });
  });

  it('uses STARTTLS settings for port 587 when explicitly configured', () => {
    assert.deepEqual(getSmtpConfig({
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
      SMTP_USER: 'mailer@example.com',
      SMTP_PASS: 'test-password',
      SMTP_FROM: 'Prince Math <noreply@example.com>',
    }), {
      host: 'smtp.example.com',
      port: 587,
      secure: false,
      user: 'mailer@example.com',
      pass: 'test-password',
      from: 'Prince Math <noreply@example.com>',
    });
  });

  it('rejects missing credentials and malformed transport settings', () => {
    assert.equal(getSmtpConfig({ SMTP_HOST: 'smtp.example.com' }), null);
    assert.equal(getSmtpConfig({
      SMTP_USER: 'mailer@example.com',
      SMTP_PASS: 'test-password',
      SMTP_PORT: '465abc',
    }), null);
    assert.equal(getSmtpConfig({
      SMTP_USER: 'mailer@example.com',
      SMTP_PASS: 'test-password',
      SMTP_SECURE: 'sometimes',
    }), null);
  });
});
