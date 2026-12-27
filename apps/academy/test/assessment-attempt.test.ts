// The decisions behind the assessment attempt fixes: what counts as unsaved, which navigations
// leave the attempt, and the link on the "not submitted" page.
import type { AssessmentStartResponse } from '@academy/shared';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../src/api/client.ts';
import {
  countUnanswered,
  hasUnsavedAnswers,
  leavesPage,
  notSubmittedAssessmentId,
} from '../src/pages/assessment/attempt.ts';

const attempt: AssessmentStartResponse = {
  attemptId: 'att-1',
  assessment: {
    id: 'getting-started-assessment',
    title: 'Getting started assessment',
    moduleId: 'getting-started',
    moduleTitle: 'Getting started',
    passPercent: 70,
    questionCount: 2,
    exerciseCount: 1,
  },
  questions: [
    {
      id: 'q-one',
      kind: 'single',
      variantIndex: 0,
      prompt: 'P',
      options: [],
      competencyIds: ['c'],
    },
    { id: 'q-two', kind: 'fill-in', variantIndex: 1, prompt: 'P', competencyIds: ['c'] },
  ],
  exercises: [
    {
      id: 'js-task',
      version: 1,
      title: 'Task',
      prompt: 'P',
      difficulty: 1,
      competencyIds: ['c'],
      acceptanceCriteria: [{ id: 'a', text: 'A' }],
      hintCount: 1,
      kind: 'js-code',
      language: 'js',
      starterCode: '// write here\n',
    },
  ],
};

describe('unanswered and unsaved items', () => {
  it('counts blank answers and untouched starter code', () => {
    expect(countUnanswered(attempt, {}, {})).toBe(3);
    expect(countUnanswered(attempt, { 'q-one': ['a'], 'q-two': ['  '] }, {})).toBe(2);
    expect(
      countUnanswered(
        attempt,
        { 'q-one': ['a'], 'q-two': ['ls'] },
        { 'js-task': 'console.log(1)' },
      ),
    ).toBe(0);
    expect(countUnanswered(attempt, {}, { 'js-task': '  // write here  ' })).toBe(3);
  });
  it('has nothing to lose before the learner answers anything', () => {
    expect(hasUnsavedAnswers(attempt, {}, {})).toBe(false);
    expect(hasUnsavedAnswers(attempt, { 'q-two': [' '] }, { 'js-task': '// write here\n' })).toBe(
      false,
    );
  });
  it('has unsaved answers after one answer or one code change', () => {
    expect(hasUnsavedAnswers(attempt, { 'q-one': ['a'] }, {})).toBe(true);
    expect(hasUnsavedAnswers(attempt, {}, { 'js-task': 'console.log(1)' })).toBe(true);
  });
});

describe('leaving the attempt', () => {
  const at = (pathname: string) => ({ pathname });
  it('blocks navigation to another page', () => {
    expect(
      leavesPage({ currentLocation: at('/assessments/a'), nextLocation: at('/reference') }),
    ).toBe(true);
    expect(
      leavesPage({ currentLocation: at('/assessments/a'), nextLocation: at('/assessments/b') }),
    ).toBe(true);
  });
  it('lets the page change its own hash or search', () => {
    expect(
      leavesPage({ currentLocation: at('/assessments/a'), nextLocation: at('/assessments/a') }),
    ).toBe(false);
  });
});

describe('notSubmittedAssessmentId', () => {
  it('reads the assessment from the error details', () => {
    const e = new ApiError(409, 'NOT_SUBMITTED', 'Not yet.', { assessmentId: 'getting-started' });
    expect(notSubmittedAssessmentId(e)).toBe('getting-started');
  });
  it('returns nothing for an older server, odd details, or another error', () => {
    expect(
      notSubmittedAssessmentId(new ApiError(409, 'NOT_SUBMITTED', 'Not yet.')),
    ).toBeUndefined();
    expect(
      notSubmittedAssessmentId(new ApiError(409, 'NOT_SUBMITTED', 'x', { assessmentId: 3 })),
    ).toBeUndefined();
    expect(
      notSubmittedAssessmentId(new ApiError(404, 'NOT_FOUND', 'x', { assessmentId: 'a' })),
    ).toBeUndefined();
  });
});
