import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { redactStudyGroupRecord } from './entityPrivacy.js';

describe('redactStudyGroupRecord', () => {
  it('hides other members emails but identifies the current user membership', () => {
    assert.deepEqual(
      redactStudyGroupRecord('StudyGroupMember', {
        id: 'member-1',
        group_id: 'group-1',
        user_email: 'student@example.com',
      }, { email: 'viewer@example.com', role: 'student' }),
      { id: 'member-1', group_id: 'group-1', is_current_user: false },
    );
  });

  it('hides a group creator email while preserving creator status', () => {
    assert.deepEqual(
      redactStudyGroupRecord('StudyGroup', {
        id: 'group-1',
        creator_email: 'viewer@example.com',
      }, { email: 'viewer@example.com', role: 'student' }),
      { id: 'group-1', is_creator: true },
    );
  });

  it('keeps administrator data while deriving page status flags', () => {
    assert.deepEqual(
      redactStudyGroupRecord('StudyGroup', {
        creator_email: 'student@example.com',
      }, { email: 'student@example.com', role: 'admin' }),
      { creator_email: 'student@example.com', is_creator: true },
    );
  });
});
