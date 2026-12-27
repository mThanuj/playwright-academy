import request from './request.ts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pickVariant } from '@academy/curriculum';
import {
  ApiErrorSchema,
  AssessmentResultResponseSchema,
  AssessmentStartResponseSchema,
} from '@academy/shared';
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
    // Grading an assessment never writes lesson practice state for its code task. (The lesson
    // exercise endpoints refuse assessment-only exercises, so check the database directly.)
    const where = { exerciseId: 'fx-js-assess' };
    expect(await ctx.db.exerciseProgress.findUnique({ where })).toBeNull();
    expect(await ctx.db.submission.count({ where })).toBe(0);
  });

  it('names the assessment when an attempt has not been submitted', async () => {
    const start = AssessmentStartResponseSchema.parse(
      (await request(ctx.app).post('/api/assessments/fx-assessment-1/attempts').send({})).body,
    );
    const r = await request(ctx.app)
      .get(`/api/assessments/attempts/${start.attemptId}`)
      .expect(409);
    expect(ApiErrorSchema.parse(r.body)).toEqual({
      error: {
        code: 'NOT_SUBMITTED',
        message: 'This attempt has not been submitted yet, so there are no results to show.',
        details: { assessmentId: 'fx-assessment-1' },
      },
    });
  });

  it('404s unknown assessments and attempts', async () => {
    await request(ctx.app).get('/api/assessments/nope').expect(404);
    await request(ctx.app)
      .post('/api/assessments/attempts/nope/submit')
      .send({ answers: [], code: {} })
      .expect(404);
  });
});
