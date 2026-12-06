import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isOwnedProfilePhotoUrl, PROFILE_PHOTO_FIELDS } from './profilePhotoRules.js';

const storageUrl = 'https://academy.supabase.co/storage/v1/object/public/prince-math';
const validPath = '/profiles/user-123/avatar/550e8400-e29b-41d4-a716-446655440000.jpg';

describe('profile photo URL validation', () => {
  it('accepts a photo URL owned by the account in its assigned slot', () => {
    assert.equal(PROFILE_PHOTO_FIELDS.avatar_url, 'avatar');
    assert.equal(
      isOwnedProfilePhotoUrl(`${storageUrl}${validPath}`, 'user-123', 'avatar', 'https://academy.supabase.co', 'prince-math'),
      true,
    );
  });

  it('rejects another account, another slot, a different bucket, and non-image paths', () => {
    const baseArgs = ['https://academy.supabase.co', 'prince-math'];
    const url = `${storageUrl}${validPath}`;
    assert.equal(isOwnedProfilePhotoUrl(url, 'other-user', 'avatar', ...baseArgs), false);
    assert.equal(isOwnedProfilePhotoUrl(url, 'user-123', 'cover', ...baseArgs), false);
    assert.equal(isOwnedProfilePhotoUrl(url.replace('prince-math', 'other-bucket'), 'user-123', 'avatar', ...baseArgs), false);
    assert.equal(isOwnedProfilePhotoUrl(`${storageUrl}${validPath}.svg`, 'user-123', 'avatar', ...baseArgs), false);
    assert.equal(isOwnedProfilePhotoUrl(`${storageUrl}${validPath}?token=private`, 'user-123', 'avatar', ...baseArgs), false);
  });
});
