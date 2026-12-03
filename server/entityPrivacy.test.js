import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canReadUserRecord, redactCommentRecord, redactStudyGroupRecord } from './entityPrivacy.js';

describe('canReadUserRecord', () => {
  it('limits user records to their owner or an administrator', () => {
    const record = { id: 'user-1' };
    assert.equal(canReadUserRecord({ id: 'user-1', role: 'student' }, record), true);
    assert.equal(canReadUserRecord({ id: 'user-2', role: 'student' }, record), false);
    assert.equal(canReadUserRecord({ id: 'user-2', role: 'admin' }, record), true);
    assert.equal(canReadUserRecord(null, record), false);
  });
});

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

  describe('redactCommentRecord', () => {
    it('keeps the author name and content but never returns an email address', () => {
      assert.deepEqual(
        redactCommentRecord('Comment', {
          id: 'comment-1',
          author_name: 'Student Name',
          author_email: 'student@example.com',
          content: 'A question',
        }),
        {
          id: 'comment-1',
          author_name: 'Student Name',
          content: 'A question',
        },
      );
    });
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
