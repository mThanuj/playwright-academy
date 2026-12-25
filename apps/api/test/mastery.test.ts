import { describe, expect, it } from 'vitest';
import { loadFixtureCurriculum } from '@academy/curriculum/testing';
import type { ProgressFacts } from '../src/progression/facts.ts';
import {
  competencyLevels,
  continueLesson,
  recommendations,
  weakAreas,
} from '../src/progression/mastery.ts';

const c = loadFixtureCurriculum();
const facts = (
  p: Partial<{
    lessons: [string, string, number?][];
    exercises: [string, string, number, number][];
    assessments: [string, boolean, number | null, string[]][];
  }> = {},
): ProgressFacts => ({
  lessons: new Map(
    (p.lessons ?? []).map(([id, status, t]) => [
      id,
      { status: status as never, updatedAt: new Date(t ?? 0) },
    ]),
  ),
  exercises: new Map(
    (p.exercises ?? []).map(([id, status, attempts, failedAttempts]) => [
      id,
      { status: status as never, attempts, failedAttempts },
    ]),
  ),
  assessments: new Map(
    (p.assessments ?? []).map(([id, passed, bestPercent, latestFailedCompetencies]) => [
      id,
      { passed, bestPercent, latestFailedCompetencies },
    ]),
  ),
});

describe('competencyLevels', () => {
  it('is not-started with no progress', () => {
    expect([...competencyLevels(c, facts()).values()]).toEqual([
      'not-started',
      'not-started',
      'not-started',
    ]);
  });
  it('is introduced once a related lesson starts', () => {
    expect(
      competencyLevels(c, facts({ lessons: [['fx-lesson-a', 'in-progress']] })).get('fx-comp-a'),
    ).toBe('introduced');
  });
  it('is practicing once a related exercise passes', () => {
    expect(
      competencyLevels(c, facts({ exercises: [['fx-quiz-a', 'passed', 1, 0]] })).get('fx-comp-a'),
    ).toBe('practicing');
  });
  it('is proficient when the completed lesson’s exercises all pass', () => {
    expect(
      competencyLevels(
        c,
        facts({
          lessons: [['fx-lesson-a', 'completed']],
          exercises: [['fx-quiz-a', 'passed', 1, 0]],
        }),
      ).get('fx-comp-a'),
    ).toBe('proficient');
  });
  it('is only introduced when a completed lesson still has an unpassed exercise', () => {
    const f = facts({
      lessons: [['fx-lesson-b', 'completed']],
      exercises: [['fx-js-hello', 'attempted', 1, 1]],
    });
    expect(competencyLevels(c, f).get('fx-comp-b')).toBe('introduced');
  });
  it('is proficient without exercises once all related lessons are completed', () => {
    expect(
      competencyLevels(c, facts({ lessons: [['fx-lesson-c', 'completed']] })).get('fx-comp-c'),
    ).toBe('proficient');
  });
  it('requires the covering assessment for mastered; no assessment means max proficient', () => {
    const f = facts({
      lessons: [
        ['fx-lesson-a', 'completed'],
        ['fx-lesson-c', 'completed'],
      ],
      exercises: [['fx-quiz-a', 'passed', 1, 0]],
      assessments: [['fx-assessment-1', true, 90, []]],
    });
    const levels = competencyLevels(c, f);
    expect(levels.get('fx-comp-a')).toBe('mastered');
    expect(levels.get('fx-comp-c')).toBe('proficient');
  });
});

describe('weakAreas', () => {
  it('flags repeated failures on unpassed exercises', () => {
    expect(weakAreas(c, facts({ exercises: [['fx-js-hello', 'attempted', 2, 2]] }))).toEqual([
      { competencyId: 'fx-comp-b', reason: '2 unsuccessful attempts on Print Hello' },
    ]);
  });
  it('ignores failures once passed', () => {
    expect(weakAreas(c, facts({ exercises: [['fx-js-hello', 'passed', 3, 2]] }))).toEqual([]);
  });
  it('flags competencies missed in a failed assessment', () => {
    expect(
      weakAreas(c, facts({ assessments: [['fx-assessment-1', false, 40, ['fx-comp-a']]] })),
    ).toEqual([{ competencyId: 'fx-comp-a', reason: 'Missed questions in Fixture assessment' }]);
  });
});

describe('continueLesson', () => {
  it('prefers the most recently active in-progress lesson', () => {
    expect(
      continueLesson(
        c,
        facts({
          lessons: [
            ['fx-lesson-a', 'in-progress', 1],
            ['fx-lesson-c', 'in-progress', 5],
          ],
        }),
      ),
    ).toBe('fx-lesson-c');
  });
  it('falls back to the first incomplete lesson, then null', () => {
    expect(continueLesson(c, facts({ lessons: [['fx-lesson-a', 'completed']] }))).toBe(
      'fx-lesson-b',
    );
    expect(
      continueLesson(
        c,
        facts({
          lessons: [
            ['fx-lesson-a', 'completed'],
            ['fx-lesson-b', 'completed'],
            ['fx-lesson-c', 'completed'],
          ],
        }),
      ),
    ).toBeNull();
  });
});

describe('recommendations', () => {
  it('suggests the next lesson for a new learner', () => {
    expect(recommendations(c, facts())).toEqual([
      {
        kind: 'lesson',
        id: 'fx-lesson-a',
        title: 'Lesson A',
        reason: 'Next on your learning path.',
      },
    ]);
  });
  it('puts review of a failed exercise first, then weak areas, prerequisites, next lesson, and assessments; dedupes and caps', () => {
    const f = facts({
      lessons: [
        ['fx-lesson-a', 'completed'],
        ['fx-lesson-b', 'completed'],
        ['fx-lesson-c', 'in-progress', 9],
      ],
      exercises: [
        ['fx-quiz-a', 'passed', 1, 0],
        ['fx-js-hello', 'attempted', 2, 2],
      ],
    });
    const recs = recommendations(c, f);
    expect(recs.map((r) => `${r.kind}:${r.id}`)).toEqual([
      'lesson:fx-lesson-b',
      'lesson:fx-lesson-c',
      'module:fx-module-1',
    ]);
    expect(recs[2]!.reason).toBe('You finished the lessons. Take the assessment to show mastery.');
    expect(recommendations(c, f, 1)).toHaveLength(1);
  });
});
