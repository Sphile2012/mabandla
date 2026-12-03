import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { matchesLessonSearch } from './lessonSearch.js';

const lesson = {
  title: 'Quadratic Equations',
  description: 'Solving equations by factorisation',
  topic: 'Algebra',
  grade: 'Grade 10',
  tier: 'Standard',
  created_at: '2026-03-14T09:30:00.000Z',
};

describe('matchesLessonSearch', () => {
  it('matches each search word across the lesson title, topic, and description', () => {
    assert.equal(matchesLessonSearch(lesson, 'quadratic algebra'), true);
    assert.equal(matchesLessonSearch(lesson, 'factorisation calculus'), false);
  });

  it('filters inclusively by an upload-date range and accepts the API date alias', () => {
    assert.equal(matchesLessonSearch(lesson, '', { from: '2026-03-14', to: '2026-03-14' }), true);
    assert.equal(matchesLessonSearch(lesson, '', { from: '2026-03-15', to: '2026-03-20' }), false);
    assert.equal(matchesLessonSearch(lesson, '', { from: '2026-03-01', to: '2026-03-20' }), true);
    assert.equal(matchesLessonSearch({ ...lesson, created_date: '2026-03-15' }, '', {
      from: '2026-03-15',
      to: '2026-03-15',
    }), true);
  });

  it('supports an open-ended start or end date', () => {
    assert.equal(matchesLessonSearch(lesson, '', { from: '2026-03-15' }), false);
    assert.equal(matchesLessonSearch(lesson, '', { to: '2026-03-15' }), true);
  });
});
