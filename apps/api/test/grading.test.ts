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

// Lesson quizzes use the same hint and solution endpoints and policy as code exercises.
describe('quiz hints and solution', () => {
  const quizAnswers = [
    { questionId: 'fx-q-single', variantIndex: 0, answer: ['a'] },
    { questionId: 'fx-q-multi', variantIndex: 0, answer: ['a', 'c'] },
    { questionId: 'fx-q-fill', variantIndex: 0, answer: ['pwd'] },
  ];

  it('serves hints one at a time, then the solution after confirmation', async () => {
    const before = await request(ctx.app).get('/api/exercises/fx-quiz-a').expect(200);
    expect(before.body.state.solution).toMatchObject({ available: false });
    await request(ctx.app).get('/api/exercises/fx-quiz-a/solution').expect(403);

    const hint = await request(ctx.app)
      .post('/api/exercises/fx-quiz-a/hints/next')
      .send({})
      .expect(200);
    expect(hint.body).toEqual({
      hint: { index: 0, markdown: 'Read each option carefully.' },
      hintsRevealed: 1,
      hintCount: 1,
    });
    const more = await request(ctx.app)
      .post('/api/exercises/fx-quiz-a/hints/next')
      .send({})
      .expect(409);
    expect(more.body.error.code).toBe('NO_MORE_HINTS');

    const after = await request(ctx.app).get('/api/exercises/fx-quiz-a').expect(200);
    expect(after.body.state.hintsRevealed).toEqual([
      { index: 0, markdown: 'Read each option carefully.' },
    ]);
    expect(after.body.state.solution).toMatchObject({
      available: true,
      requiresConfirmation: true,
    });
    const confirm = await request(ctx.app).get('/api/exercises/fx-quiz-a/solution').expect(409);
    expect(confirm.body.error.code).toBe('CONFIRMATION_REQUIRED');
    const ok = await request(ctx.app)
      .get('/api/exercises/fx-quiz-a/solution?confirm=true')
      .expect(200);
    expect(ok.body.solution).toEqual({
      explanation: 'See each answer explanation.',
      alternatives: 'None.',
      commonMistakes: 'Rushing.',
    });
  });

  it('unlocks the solution without confirmation once the quiz is passed', async () => {
    const r = await request(ctx.app)
      .post('/api/exercises/fx-quiz-a/submissions')
      .send({ kind: 'quiz', answers: quizAnswers })
      .expect(201);
    expect(r.body.state.solution).toMatchObject({ available: true, requiresConfirmation: false });
    await request(ctx.app).get('/api/exercises/fx-quiz-a/solution').expect(200);
  });
});
