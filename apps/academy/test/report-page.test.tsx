// The submission report: quiz answers read as words (not option IDs), and the result panel uses
// answer wording that fits the kind of exercise.
import type { SubmissionDetailResponse } from '@academy/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { answerLabelsFor, ReportBody } from '../src/pages/results/SubmissionReportPage.tsx';
import { quizResult } from './real-results.ts';

const html = (el: React.ReactElement) => renderToStaticMarkup(<MemoryRouter>{el}</MemoryRouter>);

const quizReport = (answers: string[][]): SubmissionDetailResponse => ({
  submission: {
    id: 's-1',
    exerciseId: 'quiz-paths',
    exerciseTitle: 'Paths',
    lessonId: 'l-one',
    source: 'quiz',
    status: 'failed',
    scorePercent: 50,
    createdAt: '2026-12-28T10:00:00.000Z',
    payload: {
      kind: 'quiz',
      answers: answers.map((answer, i) => ({
        questionId: ['q-single', 'q-fill'][i]!,
        variantIndex: 0,
        answer,
      })),
    },
  },
  result: quizResult(answers),
});

describe('answerLabelsFor', () => {
  it('uses code wording for code and answer wording for quizzes', () => {
    expect(answerLabelsFor('code')).toEqual({ expected: 'Expected', actual: 'Your output' });
    expect(answerLabelsFor('quiz')).toEqual({ expected: 'Correct answer', actual: 'Your answer' });
  });
});

describe('ReportBody for a quiz', () => {
  const out = html(<ReportBody data={quizReport([['b'], ['node nope.js']])} />);

  it('never says "Your output" or "Expected" over a quiz answer', () => {
    expect(out).not.toContain('Your output');
    expect(out).not.toContain('>Expected<');
    expect(out).toContain('Correct answer');
    expect(out).toContain('Your answer');
  });
  it('lists what the learner answered as text, not as option IDs', () => {
    const submission = out.slice(out.indexOf('id="submission-heading"'));
    expect(submission).toMatch(/\bls\b/); // the option text the learner chose (option b)
    expect(submission).toContain('node nope.js');
    expect(submission).not.toMatch(/<li[^>]*>b<\/li>/);
    expect(submission).not.toMatch(/>b</);
  });
  it('says so when a question was left blank', () => {
    const blank = html(<ReportBody data={quizReport([[], ['']])} />);
    expect(blank).toContain('No answer given.');
  });
});
