# Task 9: API grading: run, submissions, solutions, assessments

**Goal:** Fill `apps/api/src/routes/grading.ts`: sandboxed runs, graded submissions with
persistence and progress updates, the guarded solution endpoint, submission history, and seeded,
retakeable module assessments with per-item explanations.

**Files:**

- Modify: `apps/api/src/routes/grading.ts` (only this route file)
- Create: `apps/api/src/grading/{submissions.ts,assessments.ts,recommend.ts}`
- Test: `apps/api/test/grading.test.ts`, `apps/api/test/assessments.test.ts`

**Interfaces:**

- Consumes: Task 6 `AppDeps`, `HttpError`, `notFound`, `parseBody`, `requireExercise`,
  `requireAssessment`, `exerciseStateDto`, `ensureLearner`, `quizVariantIndex`, `solutionAvailability`,
  `createTestContext`, `fakeRunner`; `evaluateCodeSubmission`, `evaluateQuizSubmission`,
  `gradeQuestion`, `QuizInputError`, `explainSandboxOutcome`, `toResultLogs`; curriculum
  `toPublicExercise`, `resolveQuestion`, `pickVariant`; shared request/response schemas.
- Produces:
  ```ts
  // grading/recommend.ts (Task 10 may import it)
  export function lessonForCompetencies(c: Curriculum, competencyIds: string[]): Lesson | undefined; // first lesson in path order sharing any competency
  export function recommendationsForFailure(c: Curriculum, exerciseId: string): Recommendation[]; // [lesson containing exercise] or []
  // grading/submissions.ts
  export function toSubmissionSummary(c: Curriculum, row: Submission): SubmissionSummary;
  ```

## Endpoints

| Method & path                                  | Behaviour                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /run`                                    | body `RunRequestSchema`; `deps.runner.run(code)`; respond `{ outcome: kind, logs: toResultLogs(o), errors: explainSandboxOutcome(o), durationMs }`. Not persisted.                                                                                                                                                           |
| `POST /exercises/:id/submissions`              | body `SubmissionRequestSchema`. Kind must match exercise kind (else 400 `WRONG_SUBMISSION_KIND` "This exercise expects {code                                                                                                                                                                                                 | quiz answers}."). Code → `evaluateCodeSubmission`; quiz → `evaluateQuizSubmission` with the exercise's questions/keys (`QuizInputError` → 400 `INVALID_ANSWER`). If not passed, `result.recommendations = recommendationsForFailure(...)`. In ONE transaction: create `Submission` (source `editor` for code, `quiz` for quiz; payload = request JSON; result JSON; status; scorePercent; exerciseVersion), upsert `ExerciseProgress` (attempts+1; failedAttempts+1 if not passed; status `passed` if passed else keep `passed` if already, otherwise `attempted`; bestScore = max; for code also `draftCode = code`). Respond `{ submissionId, result, state: exerciseStateDto }` (201). |
| `GET /exercises/:id/solution`                  | `?confirm=true` optional. Availability from `exerciseStateDto(...).solution`. Not available → 403 `SOLUTION_LOCKED` with `reason` as message. Requires confirmation and no `confirm=true` → 409 `CONFIRMATION_REQUIRED` with reason. Else set `solutionViewedAt` (first time) and respond `{ solution: referenceSolution }`. |
| `GET /submissions`                             | `?exerciseId=&limit=` (default 20, max 100, newest first) → `{ submissions: SubmissionSummary[] }`.                                                                                                                                                                                                                          |
| `GET /submissions/:id`                         | → `{ submission: summary + payload, result }`; 404 if missing.                                                                                                                                                                                                                                                               |
| `GET /assessments/:id`                         | → `{ assessment: info, attempts (newest first, all), bestPercent, passed }`.                                                                                                                                                                                                                                                 |
| `POST /assessments/:id/attempts`               | seed = `Math.floor(deps.random() * 2**31)`; create attempt; respond `{ attemptId, assessment: info, questions: resolveQuestion(q, pickVariant(seed, q.id, q.variants.length)) in order, exercises: toPublicExercise of each exercise }` (201).                                                                               |
| `POST /assessments/attempts/:attemptId/submit` | body `AssessmentSubmitRequestSchema`. 404 unknown attempt; 409 `ALREADY_SUBMITTED` "This attempt was already submitted. Start a new attempt to try again." Grade (below), store `submittedAt`, `scorePercent`, `passed`, `answers`, `result` (the full response JSON). Respond `AssessmentResultResponse`.                   |
| `GET /assessments/attempts/:attemptId`         | stored result of a submitted attempt (404 if unknown, 409 `NOT_SUBMITTED` if not yet submitted).                                                                                                                                                                                                                             |
| `GET /assessment-attempts`                     | 20 newest submitted attempts as `AssessmentAttemptSummary[]` → `{ attempts }`.                                                                                                                                                                                                                                               |

`info` = `{ id, title, moduleId, moduleTitle, passPercent, questionCount, exerciseCount }`.

**Assessment grading** (`grading/assessments.ts`):

```ts
// Variant comes from the SERVER seed (client variantIndex is ignored), so answers can't pick easier variants.
const items: AssessmentItemResult[] = [];
for (const qid of assessment.questionIds) {
  const def = c.questionById.get(qid)!;
  const variantIndex = pickVariant(attempt.seed, qid, def.variants.length);
  const given = body.answers.find((a) => a.questionId === qid);
  const grade = gradeQuestion(
    def,
    c.keyByQuestionId.get(qid)!,
    given ? { ...given, variantIndex } : undefined,
  );
  items.push({
    itemId: qid,
    kind: 'question',
    title: def.variants[variantIndex]!.prompt,
    correct: grade.correct,
    earned: grade.correct ? 1 : 0,
    possible: 1,
    feedback: grade.feedback,
    explanation: `${grade.explanation} Correct answer: ${grade.correctAnswer.join(', ')}.`,
    competencyIds: def.competencyIds,
  });
}
for (const eid of assessment.exerciseIds) {
  const def = c.exerciseById.get(eid)!; // js-code (validator guarantees)
  const code = body.code[eid] ?? '';
  const result = await evaluateCodeSubmission({
    exercise: toPublicExercise(def) as PublicJsExercise,
    grader: c.graderByExerciseId.get(eid)!,
    code,
    runner,
  });
  const earned = Math.round(2 * result.score.percent) / 100; // up to 2 points, partial credit
  items.push({
    itemId: eid,
    kind: 'exercise',
    title: def.title,
    correct: result.status === 'passed',
    earned,
    possible: 2,
    feedback:
      result.status === 'passed' ? 'Passed.' : 'Not yet. See the requirement details below.',
    explanation: result.requirements.map((r) => `${r.text}: ${r.message}`).join(' '),
    competencyIds: def.competencyIds,
    result,
  });
}
const earned = items.reduce((n, i) => n + i.earned, 0);
const possible = items.reduce((n, i) => n + i.possible, 0);
const scorePercent = Math.round((100 * earned) / possible);
const passed = scorePercent >= assessment.passPercent;
// recommendations: for each incorrect item, lessonForCompetencies(item.competencyIds) → kind 'lesson',
// reason `Review this lesson: you missed "${item.title}".` (dedupe by lesson id, max 5)
```

Assessment code tasks do NOT create `Submission` rows or change `ExerciseProgress` (they are
assessment evidence, recorded in the attempt).

## Tests (write first; all use `createTestContext`)

`apps/api/test/grading.test.ts` — use `fakeRunner` so tests are fast and deterministic, plus ONE
test with the real sandbox:

```ts
import request from './request.ts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RunResponseSchema, SubmissionResponseSchema } from '@academy/shared';
import { createTestContext, fakeRunner } from './helpers.ts';

const printsHello = fakeRunner((code) =>
  code.includes('"Hello"')
    ? { logs: [{ stream: 'stdout', text: 'Hello' }] }
    : { logs: [{ stream: 'stdout', text: 'Helo' }] },
);
let ctx: Awaited<ReturnType<typeof createTestContext>>;
beforeEach(async () => {
  ctx = await createTestContext({ runner: printsHello });
});
afterEach(async () => ctx.cleanup());

const submitCode = (code: string) =>
  request(ctx.app).post('/api/exercises/fx-js-hello/submissions').send({ kind: 'code', code });

describe('POST /api/run', () => {
  it('returns logs and explained errors', async () => {
    const real = await createTestContext();
    try {
      const r = await request(real.app)
        .post('/api/run')
        .send({ code: 'consol.log(1)' })
        .expect(200);
      const body = RunResponseSchema.parse(r.body);
      expect(body.outcome).toBe('runtime-error');
      expect(body.errors[0]?.explanation).toContain('`consol`');
    } finally {
      await real.cleanup();
    }
  });
  it('rejects oversized code', async () => {
    await request(ctx.app)
      .post('/api/run')
      .send({ code: 'x'.repeat(50_001) })
      .expect(400);
  });
});

describe('code submissions', () => {
  it('fails, then passes, updating attempts, status, best score, draft, and history', async () => {
    const fail = await submitCode('console.log("Helo")').expect(201);
    const failed = SubmissionResponseSchema.parse(fail.body);
    expect(failed.result.status).toBe('failed');
    expect(failed.result.recommendations).toEqual([
      { kind: 'lesson', id: 'fx-lesson-b', title: 'Lesson B', reason: expect.any(String) },
    ]);
    expect(failed.state).toMatchObject({
      status: 'attempted',
      attempts: 1,
      bestScore: 0,
      draftCode: 'console.log("Helo")',
    });

    const pass = await submitCode('console.log("Hello")').expect(201);
    expect(pass.body.result.status).toBe('passed');
    expect(pass.body.state).toMatchObject({ status: 'passed', attempts: 2, bestScore: 100 });
    expect(pass.body.state.solution).toMatchObject({
      available: true,
      requiresConfirmation: false,
    });

    await submitCode('console.log("Helo")').expect(201);
    const after = await request(ctx.app).get('/api/exercises/fx-js-hello').expect(200);
    expect(after.body.state).toMatchObject({ status: 'passed', attempts: 3, bestScore: 100 });

    const list = await request(ctx.app).get('/api/submissions?exerciseId=fx-js-hello').expect(200);
    expect(list.body.submissions.map((s: { status: string }) => s.status)).toEqual([
      'failed',
      'passed',
      'failed',
    ]);
    expect(list.body.submissions[0]).toMatchObject({
      exerciseTitle: 'Print Hello',
      lessonId: 'fx-lesson-b',
      source: 'editor',
    });

    const detail = await request(ctx.app)
      .get(`/api/submissions/${pass.body.submissionId}`)
      .expect(200);
    expect(detail.body.submission.payload).toEqual({ kind: 'code', code: 'console.log("Hello")' });
    expect(detail.body.result.status).toBe('passed');
  });

  it('rejects the wrong submission kind and unknown exercises', async () => {
    const r = await request(ctx.app)
      .post('/api/exercises/fx-js-hello/submissions')
      .send({
        kind: 'quiz',
        answers: [{ questionId: 'fx-q-fill', variantIndex: 0, answer: ['pwd'] }],
      })
      .expect(400);
    expect(r.body.error.code).toBe('WRONG_SUBMISSION_KIND');
    await request(ctx.app)
      .post('/api/exercises/nope/submissions')
      .send({ kind: 'code', code: '' })
      .expect(404);
  });
});

describe('quiz submissions', () => {
  it('grades answers with explanations and rotates variants on retake', async () => {
    const answers = [
      { questionId: 'fx-q-single', variantIndex: 0, answer: ['a'] },
      { questionId: 'fx-q-multi', variantIndex: 0, answer: ['a', 'c'] },
      { questionId: 'fx-q-fill', variantIndex: 0, answer: ['pwd'] },
    ];
    const r = await request(ctx.app)
      .post('/api/exercises/fx-quiz-a/submissions')
      .send({ kind: 'quiz', answers })
      .expect(201);
    expect(r.body.result.status).toBe('passed'); // 2 of 3 = 67% >= 66
    expect(r.body.result.requirements[0]).toMatchObject({
      criterionId: 'fx-q-single',
      status: 'not-met',
    });
    expect(r.body.result.requirements[0].message).toContain('A is wrong here.');
    const next = await request(ctx.app).get('/api/exercises/fx-quiz-a').expect(200);
    expect(next.body.questions[0].variantIndex).toBe(1);
  });
  it('rejects an impossible variant index', async () => {
    const r = await request(ctx.app)
      .post('/api/exercises/fx-quiz-a/submissions')
      .send({
        kind: 'quiz',
        answers: [{ questionId: 'fx-q-single', variantIndex: 9, answer: ['a'] }],
      })
      .expect(400);
    expect(r.body.error.code).toBe('INVALID_ANSWER');
  });
});

describe('solutions', () => {
  it('is locked, then requires confirmation after 3 attempts, then is served', async () => {
    const locked = await request(ctx.app).get('/api/exercises/fx-js-hello/solution').expect(403);
    expect(locked.body.error.code).toBe('SOLUTION_LOCKED');
    for (let i = 0; i < 3; i++) await submitCode('console.log("Helo")').expect(201);
    const confirm = await request(ctx.app).get('/api/exercises/fx-js-hello/solution').expect(409);
    expect(confirm.body.error.code).toBe('CONFIRMATION_REQUIRED');
    const ok = await request(ctx.app)
      .get('/api/exercises/fx-js-hello/solution?confirm=true')
      .expect(200);
    expect(ok.body.solution.code).toBe('console.log("Hello");\n');
  });
});
```

`apps/api/test/assessments.test.ts` (real sandbox for the code task; `random: () => 0` gives seed 0):

```ts
import request from './request.ts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pickVariant } from '@academy/curriculum';
import { AssessmentResultResponseSchema, AssessmentStartResponseSchema } from '@academy/shared';
import { createTestContext } from './helpers.ts';

let ctx: Awaited<ReturnType<typeof createTestContext>>;
beforeEach(async () => {
  ctx = await createTestContext({ random: () => 0 });
});
afterEach(async () => ctx.cleanup());

const correctSingle = (variant: number) => (variant === 0 ? 'yes' : 'no');

describe('assessments', () => {
  it('starts an attempt with seeded variants and no answers', async () => {
    const r = await request(ctx.app)
      .post('/api/assessments/fx-assessment-1/attempts')
      .send({})
      .expect(201);
    const body = AssessmentStartResponseSchema.parse(r.body);
    expect(body.questions.map((q) => q.id)).toEqual(['fx-q-assess-single', 'fx-q-assess-predict']);
    expect(body.questions[0]!.variantIndex).toBe(pickVariant(0, 'fx-q-assess-single', 2));
    expect(body.exercises.map((e) => e.id)).toEqual(['fx-js-assess']);
    expect(JSON.stringify(r.body)).not.toMatch(/correct|referenceSolution/);
  });

  it('grades a perfect attempt, ignores client variant indexes, and records history', async () => {
    const start = AssessmentStartResponseSchema.parse(
      (await request(ctx.app).post('/api/assessments/fx-assessment-1/attempts').send({})).body,
    );
    const v = start.questions[0]!.variantIndex;
    const r = await request(ctx.app)
      .post(`/api/assessments/attempts/${start.attemptId}/submit`)
      .send({
        answers: [
          { questionId: 'fx-q-assess-single', variantIndex: 1 - v, answer: [correctSingle(v)] },
          { questionId: 'fx-q-assess-predict', variantIndex: 0, answer: ['2'] },
        ],
        code: { 'fx-js-assess': 'console.log("A");\nconsole.log("B");' },
      })
      .expect(200);
    const result = AssessmentResultResponseSchema.parse(r.body);
    expect(result).toMatchObject({ scorePercent: 100, passed: true });
    expect(result.items.map((i) => [i.itemId, i.correct, i.earned, i.possible])).toEqual([
      ['fx-q-assess-single', true, 1, 1],
      ['fx-q-assess-predict', true, 1, 1],
      ['fx-js-assess', true, 2, 2],
    ]);
    const again = await request(ctx.app)
      .post(`/api/assessments/attempts/${start.attemptId}/submit`)
      .send({ answers: [], code: {} })
      .expect(409);
    expect(again.body.error.code).toBe('ALREADY_SUBMITTED');
    const summary = await request(ctx.app).get('/api/assessments/fx-assessment-1').expect(200);
    expect(summary.body).toMatchObject({ bestPercent: 100, passed: true });
    expect(summary.body.attempts).toHaveLength(1);
    const stored = await request(ctx.app)
      .get(`/api/assessments/attempts/${start.attemptId}`)
      .expect(200);
    expect(stored.body.scorePercent).toBe(100);
    const list = await request(ctx.app).get('/api/assessment-attempts').expect(200);
    expect(list.body.attempts[0]).toMatchObject({
      assessmentId: 'fx-assessment-1',
      assessmentTitle: 'Fixture assessment',
      passed: true,
    });
  });

  it('fails below the pass mark, explains misses, and recommends lessons', async () => {
    const start = AssessmentStartResponseSchema.parse(
      (await request(ctx.app).post('/api/assessments/fx-assessment-1/attempts').send({})).body,
    );
    const r = await request(ctx.app)
      .post(`/api/assessments/attempts/${start.attemptId}/submit`)
      .send({
        answers: [{ questionId: 'fx-q-assess-predict', variantIndex: 0, answer: ['11'] }],
        code: {},
      })
      .expect(200);
    expect(r.body).toMatchObject({ scorePercent: 0, passed: false });
    expect(r.body.items[1].explanation).toContain('1 + 1 is 2.');
    expect(r.body.recommendations.map((x: { id: string }) => x.id)).toEqual([
      'fx-lesson-a',
      'fx-lesson-b',
    ]);
    const ex = await request(ctx.app).get('/api/exercises/fx-js-assess').expect(200);
    expect(ex.body.state.attempts).toBe(0);
  });

  it('404s unknown assessments and attempts', async () => {
    await request(ctx.app).get('/api/assessments/nope').expect(404);
    await request(ctx.app)
      .post('/api/assessments/attempts/nope/submit')
      .send({ answers: [], code: {} })
      .expect(404);
  });
});
```

## Steps

- [ ] Write both test files; run `npx vitest run --project api test/grading.test.ts test/assessments.test.ts` → FAIL.
- [ ] Implement `grading/recommend.ts`, `grading/submissions.ts`, `grading/assessments.ts`, and the
      routes in `routes/grading.ts`. Validate each response with its shared schema before sending.
- [ ] Run all API tests: `npx vitest run --project api` → PASS.
- [ ] `npx eslint apps/api && npx prettier --write apps/api && npm run typecheck -w @academy/api` → clean.
- [ ] **Commit on your branch**: `git add -A && git commit -m "Add grading, submissions, solutions, and assessments API"`.
