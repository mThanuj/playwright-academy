# Task 10: API progression: mastery, recommendations, dashboard, learner

**Goal:** Fill `apps/api/src/routes/progression.ts`: deterministic competency levels, weak areas,
continue-learning, recommendations, the dashboard summary, learner name, and progress reset.

**Files:**

- Modify: `apps/api/src/routes/progression.ts` (only this route file)
- Create: `apps/api/src/progression/{facts.ts,mastery.ts}`
- Test: `apps/api/test/mastery.test.ts` (pure), `apps/api/test/progression-routes.test.ts`

**Interfaces:**

- Consumes: Task 6 helpers (`AppDeps`, `parseBody`, `ensureLearner`, `createTestContext`,
  `fakeRunner`), shared schemas (`DashboardResponseSchema`, `LearnerUpdateSchema`,
  `LearnerResetRequestSchema`, `LearnerResponseSchema`, types `CompetencyLevel`, `Recommendation`),
  `Curriculum`. For recent submissions, build `SubmissionSummary` inline (do not import from Task 9's
  files; the two tasks run in parallel): `{ id, exerciseId, exerciseTitle, lessonId, source, status, scorePercent, createdAt }`.
- Produces:
  ```ts
  // progression/facts.ts
  export interface ProgressFacts {
    lessons: Map<string, { status: LessonStatus; updatedAt: Date }>;
    exercises: Map<string, { status: ExerciseStatus; attempts: number; failedAttempts: number }>;
    assessments: Map<
      string,
      { passed: boolean; bestPercent: number | null; latestFailedCompetencies: string[] }
    >;
  }
  export async function loadProgressFacts(db: PrismaClient): Promise<ProgressFacts>;
  // progression/mastery.ts (pure)
  export function competencyLevels(c: Curriculum, f: ProgressFacts): Map<string, CompetencyLevel>;
  export function weakAreas(
    c: Curriculum,
    f: ProgressFacts,
  ): { competencyId: string; reason: string }[];
  export function continueLesson(c: Curriculum, f: ProgressFacts): string | null;
  export function recommendations(
    c: Curriculum,
    f: ProgressFacts,
    limit?: number,
  ): Recommendation[];
  ```

## Rules (exact; tests encode them)

Definitions: _related lessons_ of competency K = lessons whose `competencyIds` include K. _Related
exercises_ = exercises embedded in lessons (i.e. in `lessonIdByExerciseId`) whose `competencyIds`
include K (assessment-only exercises excluded). _Covering assessment_ = assessment of a module
whose `competencyIds` include K.

Competency level (first matching from the top):

1. `mastered`: proficient AND a covering assessment has `passed`.
2. `proficient`: ≥ 1 related lesson completed AND every related exercise whose lesson is completed
   is `passed` AND (K has no related exercises OR ≥ 1 related exercise passed).
3. `practicing`: ≥ 1 related exercise passed.
4. `introduced`: ≥ 1 related lesson `in-progress` or `completed`.
5. `not-started`.

Weak areas (in competency order, each competency at most once):

- `failedAttempts` summed over related exercises that are not passed ≥ 2 → reason
  `"{n} unsuccessful attempts on {exercise titles joined with ', '}"`.
- else K ∈ `latestFailedCompetencies` of an assessment whose latest attempt failed → reason
  `"Missed questions in {assessment title}"`. `latestFailedCompetencies` = union of
  `competencyIds` of items with `correct: false` in the latest submitted attempt's stored result
  (empty if that attempt passed).

Continue lesson: the `in-progress` lesson with the latest `updatedAt`; else the first lesson on the
default path that is not completed; else `null`.

Recommendations (priority order, dedupe by `kind:id`, cap `limit` = 5):

1. For each exercise with status `attempted` (path order): `{ kind: 'lesson', id: its lesson,
title, reason: 'Review "{lesson}" before trying "{exercise}" again.' }`, then the first other
   not-passed exercise sharing a competency, if any: `{ kind: 'exercise', id, title, lessonId,
reason: 'Extra practice on the same skill.' }`.
2. For each weak area: first not-completed related lesson (else first related lesson) →
   `{ kind: 'lesson', …, reason: 'Weak area: {competency title}.' }`.
3. If the continue lesson's module has unmet prerequisites: `{ kind: 'module', id: prereq, title,
reason: 'Recommended before "{module}".' }` for each.
4. If the continue lesson exists: `{ kind: 'lesson', id, title, reason: 'Next on your learning path.' }`.
5. For each module whose lessons are all completed and whose assessment is not passed:
   `{ kind: 'module', id: module id, title: assessment title, reason: 'You finished the lessons. Take the assessment to show mastery.' }`.

## Endpoints

| Method & path         | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /dashboard`      | `DashboardResponse`: `learnerName` (Learner.name); `overall` (lessons completed/total, related-exercises passed/total = exercises embedded in lessons, `percent` = round(100 × lessonsCompleted / lessonsTotal), 0 when total 0); `continueLesson` `{ lessonId, title, moduleTitle, status }` or null; `recommendations`; `competencies` (all, curriculum order, with level); `weakAreas` with titles; `recentSubmissions` (5 newest); `upcomingAssessments` (every assessment not passed: `{ id, title, moduleTitle, ready: all module lessons completed, bestPercent }`). |
| `GET /learner`        | `{ name, createdAt }` (ensures the row exists).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `PATCH /learner`      | body `LearnerUpdateSchema` → update name → same shape.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `POST /learner/reset` | body `LearnerResetRequestSchema` (`confirm: 'RESET'`, else 400). Delete all LessonProgress, ExerciseProgress, Submission, AssessmentAttempt rows in one transaction; keep the learner name. `{ ok: true }`.                                                                                                                                                                                                                                                                                                                                                                 |

## Tests

`apps/api/test/mastery.test.ts` (pure; facts built by hand against the fixture curriculum):

```ts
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
```

(In the second test: rule 1 gives `lesson:fx-lesson-b` (no other unpassed exercise shares
`fx-comp-b` among lesson exercises); rule 2's weak area `fx-comp-b` maps to `fx-lesson-b` again
(deduped); rule 3: module 2's prerequisite module 1 is complete, so nothing; rule 4 gives
`lesson:fx-lesson-c`; rule 5 gives `module:fx-module-1`.)

`apps/api/test/progression-routes.test.ts`:

```ts
import request from './request.ts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DashboardResponseSchema } from '@academy/shared';
import { createTestContext, fakeRunner } from './helpers.ts';

let ctx: Awaited<ReturnType<typeof createTestContext>>;
beforeEach(async () => {
  ctx = await createTestContext({
    runner: fakeRunner(() => ({ logs: [{ stream: 'stdout', text: 'nope' }] })),
  });
});
afterEach(async () => ctx.cleanup());

describe('dashboard', () => {
  it('summarises a brand-new learner', async () => {
    const r = await request(ctx.app).get('/api/dashboard').expect(200);
    const d = DashboardResponseSchema.parse(r.body);
    expect(d.learnerName).toBe('Learner');
    expect(d.overall).toEqual({
      lessonsCompleted: 0,
      lessonsTotal: 3,
      exercisesPassed: 0,
      exercisesTotal: 2,
      percent: 0,
    });
    expect(d.continueLesson).toEqual({
      lessonId: 'fx-lesson-a',
      title: 'Lesson A',
      moduleTitle: 'Fixture module 1',
      status: 'not-started',
    });
    expect(d.competencies.map((x) => x.level)).toEqual([
      'not-started',
      'not-started',
      'not-started',
    ]);
    expect(d.recentSubmissions).toEqual([]);
    expect(d.upcomingAssessments).toEqual([
      {
        id: 'fx-assessment-1',
        title: 'Fixture assessment',
        moduleTitle: 'Fixture module 1',
        ready: false,
        bestPercent: null,
      },
    ]);
  });

  it('reflects progress, failures and weak areas from real activity', async () => {
    await request(ctx.app)
      .post('/api/lessons/fx-lesson-a/progress')
      .send({ status: 'completed' })
      .expect(200);
    // Task 9 may not be merged yet in this worktree: write submission + progress rows directly.
    for (let i = 0; i < 2; i++) {
      await ctx.db.submission.create({
        data: {
          exerciseId: 'fx-js-hello',
          exerciseVersion: 1,
          source: 'editor',
          payload: '{"kind":"code","code":"x"}',
          status: 'failed',
          scorePercent: 0,
          result: '{}',
        },
      });
    }
    await ctx.db.exerciseProgress.create({
      data: { exerciseId: 'fx-js-hello', status: 'attempted', attempts: 2, failedAttempts: 2 },
    });
    const d = DashboardResponseSchema.parse(
      (await request(ctx.app).get('/api/dashboard').expect(200)).body,
    );
    expect(d.overall.lessonsCompleted).toBe(1);
    expect(d.overall.percent).toBe(33);
    expect(d.weakAreas).toEqual([
      {
        competencyId: 'fx-comp-b',
        title: 'Competency B',
        reason: '2 unsuccessful attempts on Print Hello',
      },
    ]);
    expect(d.recentSubmissions).toHaveLength(2);
    expect(d.recommendations[0]).toMatchObject({ kind: 'lesson', id: 'fx-lesson-b' });
  });
});

describe('learner', () => {
  it('reads and renames the learner', async () => {
    expect((await request(ctx.app).get('/api/learner').expect(200)).body.name).toBe('Learner');
    expect(
      (await request(ctx.app).patch('/api/learner').send({ name: '  Sam  ' }).expect(200)).body
        .name,
    ).toBe('Sam');
    await request(ctx.app).patch('/api/learner').send({ name: '' }).expect(400);
  });
  it('resets progress only with explicit confirmation, keeping the name', async () => {
    await request(ctx.app).patch('/api/learner').send({ name: 'Sam' });
    await request(ctx.app).post('/api/lessons/fx-lesson-a/progress').send({ status: 'completed' });
    await request(ctx.app).post('/api/learner/reset').send({ confirm: 'yes' }).expect(400);
    await request(ctx.app)
      .post('/api/learner/reset')
      .send({ confirm: 'RESET' })
      .expect(200, { ok: true });
    const d = (await request(ctx.app).get('/api/dashboard')).body;
    expect(d.overall.lessonsCompleted).toBe(0);
    expect(d.learnerName).toBe('Sam');
  });
});
```

## Steps

- [ ] Write both test files; run them → FAIL.
- [ ] Implement `progression/facts.ts` (one query per table; parse each assessment's latest submitted
      attempt `result` JSON with `AssessmentResultResponseSchema.safeParse` — ignore unparseable),
      `progression/mastery.ts`, and the routes. Validate the dashboard response with
      `DashboardResponseSchema.parse` before sending.
- [ ] Run `npx vitest run --project api` → PASS.
- [ ] `npx eslint apps/api && npx prettier --write apps/api && npm run typecheck -w @academy/api` → clean.
- [ ] **Commit on your branch**: `git add -A && git commit -m "Add mastery, recommendations, dashboard, and learner API"`.
