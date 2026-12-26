import request from './request.ts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AssessmentResultResponseSchema, AssessmentStartResponseSchema } from '@academy/shared';
import { createTestContext, fakeRunner } from './helpers.ts';

// `fx-js-assess` is the fixture's assessment-only code task: it appears in an assessment and in
// no lesson. The lesson exercise endpoints must not serve it, or a learner could practise the
// assessment task with feedback and unlock its reference solution before submitting.
const ID = 'fx-js-assess';
const MESSAGE = 'That exercise is part of an assessment. Open the assessment to try it.';

let ctx: Awaited<ReturnType<typeof createTestContext>>;
beforeAll(async () => {
  ctx = await createTestContext({
    random: () => 0,
    runner: fakeRunner(() => ({
      logs: [
        { stream: 'stdout', text: 'A' },
        { stream: 'stdout', text: 'B' },
      ],
    })),
  });
  // Unlock the solution as far as the lesson policy goes (3 attempts), so a 404 below proves the
  // gate, not the policy, refused it.
  await ctx.db.exerciseProgress.create({
    data: { exerciseId: ID, attempts: 3, failedAttempts: 3, status: 'attempted' },
  });
});
afterAll(async () => ctx.cleanup());

const lessonEndpoints = [
  ['GET /api/exercises/:id', () => request(ctx.app).get(`/api/exercises/${ID}`)],
  [
    'PUT /api/exercises/:id/draft',
    () => request(ctx.app).put(`/api/exercises/${ID}/draft`).send({ code: 'console.log(1)' }),
  ],
  [
    'POST /api/exercises/:id/hints/next',
    () => request(ctx.app).post(`/api/exercises/${ID}/hints/next`).send({}),
  ],
  [
    'POST /api/exercises/:id/submissions',
    () =>
      request(ctx.app)
        .post(`/api/exercises/${ID}/submissions`)
        .send({ kind: 'code', code: 'console.log("A");\nconsole.log("B");' }),
  ],
  ['GET /api/exercises/:id/solution', () => request(ctx.app).get(`/api/exercises/${ID}/solution`)],
  [
    'GET /api/exercises/:id/solution?confirm=true',
    () => request(ctx.app).get(`/api/exercises/${ID}/solution?confirm=true`),
  ],
] as const;

describe('assessment-only exercises', () => {
  it('fixture check: the exercise is in an assessment and in no lesson', () => {
    expect(ctx.curriculum.lessonIdByExerciseId.has(ID)).toBe(false);
    expect(ctx.curriculum.assessmentById.get('fx-assessment-1')?.exerciseIds).toContain(ID);
  });

  it.each(lessonEndpoints)('%s returns 404 with a pointer to the assessment', async (_, call) => {
    const r = await call().expect(404);
    expect(r.body).toEqual({ error: { code: 'NOT_FOUND', message: MESSAGE } });
    expect(r.text).not.toContain('referenceSolution');
  });

  it('records nothing for the refused calls', async () => {
    expect(await ctx.db.submission.count({ where: { exerciseId: ID } })).toBe(0);
    expect(await ctx.db.exerciseProgress.findUnique({ where: { exerciseId: ID } })).toMatchObject({
      attempts: 3,
      hintsRevealed: 0,
      draftCode: null,
      solutionViewedAt: null,
    });
  });

  it('still 404s with the usual message for an exercise that does not exist', async () => {
    const r = await request(ctx.app).get('/api/exercises/nope').expect(404);
    expect(r.body.error.message).toBe('We couldn\'t find an exercise called "nope".');
  });

  it('keeps lesson exercises working', async () => {
    await request(ctx.app).get('/api/exercises/fx-js-hello').expect(200);
  });

  it('keeps the assessment endpoints working for the same exercise', async () => {
    const start = AssessmentStartResponseSchema.parse(
      (
        await request(ctx.app)
          .post('/api/assessments/fx-assessment-1/attempts')
          .send({})
          .expect(201)
      ).body,
    );
    expect(start.exercises.map((e) => e.id)).toEqual([ID]);
    const r = await request(ctx.app)
      .post(`/api/assessments/attempts/${start.attemptId}/submit`)
      .send({ answers: [], code: { [ID]: 'console.log("A");\nconsole.log("B");' } })
      .expect(200);
    const result = AssessmentResultResponseSchema.parse(r.body);
    expect(result.items.find((i) => i.itemId === ID)).toMatchObject({ earned: 2, possible: 2 });
    await request(ctx.app).get('/api/assessments/fx-assessment-1').expect(200);
    await request(ctx.app).get(`/api/assessments/attempts/${start.attemptId}`).expect(200);
  });
});
