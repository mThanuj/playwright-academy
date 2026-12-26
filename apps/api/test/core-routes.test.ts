import request from './request.ts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CurriculumResponseSchema,
  ExerciseResponseSchema,
  LessonResponseSchema,
} from '@academy/shared';
import { appPorts, createTestContext } from './helpers.ts';

let ctx: Awaited<ReturnType<typeof createTestContext>>;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => ctx.cleanup());

describe('health and errors', () => {
  it('reports health and content version', async () => {
    const r = await request(ctx.app).get('/api/health').expect(200);
    expect(r.body).toEqual({ status: 'ok', contentVersion: ctx.curriculum.version });
  });
  it('returns the JSON error envelope for unknown API paths', async () => {
    const r = await request(ctx.app).get('/api/nope').expect(404);
    expect(r.body.error.code).toBe('NOT_FOUND');
  });
  it('rejects invalid JSON with a readable message', async () => {
    const r = await request(ctx.app)
      .post('/api/lessons/fx-lesson-a/progress')
      .set('content-type', 'application/json')
      .send('{bad')
      .expect(400);
    expect(r.body.error.code).toBe('INVALID_JSON');
  });
});

describe('curriculum', () => {
  it('lists phases, modules, lessons with statuses and prerequisites', async () => {
    const r = await request(ctx.app).get('/api/curriculum').expect(200);
    const body = CurriculumResponseSchema.parse(r.body);
    const [m1, m2] = body.phases[0]!.modules;
    expect(m1!.lessons.map((l) => [l.id, l.status])).toEqual([
      ['fx-lesson-a', 'not-started'],
      ['fx-lesson-b', 'not-started'],
    ]);
    expect(m1!.assessment).toEqual({
      id: 'fx-assessment-1',
      title: 'Fixture assessment',
      passPercent: 70,
      bestPercent: null,
      passed: false,
    });
    expect(m2!.unmetPrerequisites).toEqual([{ id: 'fx-module-1', title: 'Fixture module 1' }]);
  });
});

describe('lessons and progress', () => {
  it('returns a lesson with its public exercises and neighbours', async () => {
    const r = await request(ctx.app).get('/api/lessons/fx-lesson-b').expect(200);
    const body = LessonResponseSchema.parse(r.body);
    expect(body.module).toEqual({ id: 'fx-module-1', title: 'Fixture module 1' });
    expect(body.exercises.map((e) => e.id)).toEqual(['fx-js-hello']);
    expect(body.previousLessonId).toBe('fx-lesson-a');
    expect(body.nextLessonId).toBe('fx-lesson-c');
    expect(JSON.stringify(r.body)).not.toContain('referenceSolution');
  });

  it('404s for an unknown lesson', async () => {
    const r = await request(ctx.app).get('/api/lessons/nope').expect(404);
    expect(r.body.error.message).toBe('We couldn\'t find a lesson called "nope".');
  });

  it('records start, steps, time, and completion; never downgrades completion', async () => {
    await request(ctx.app)
      .post('/api/lessons/fx-lesson-a/progress')
      .send({ status: 'in-progress', lastStepIndex: 1, timeSpentDeltaSec: 30 })
      .expect(200);
    await request(ctx.app)
      .post('/api/lessons/fx-lesson-a/progress')
      .send({ timeSpentDeltaSec: 20, lastStepIndex: 99 })
      .expect(200);
    const done = await request(ctx.app)
      .post('/api/lessons/fx-lesson-a/progress')
      .send({ status: 'completed' })
      .expect(200);
    expect(done.body).toMatchObject({ status: 'completed', lastStepIndex: 1, timeSpentSec: 50 });
    expect(done.body.completedAt).toEqual(expect.any(String));
    const again = await request(ctx.app)
      .post('/api/lessons/fx-lesson-a/progress')
      .send({ status: 'in-progress' })
      .expect(200);
    expect(again.body.status).toBe('completed');
  });

  it('clamps lastStepIndex to the last step and rejects bad deltas', async () => {
    const r = await request(ctx.app)
      .post('/api/lessons/fx-lesson-c/progress')
      .send({ lastStepIndex: 50 })
      .expect(200);
    expect(r.body.lastStepIndex).toBe(0);
    await request(ctx.app)
      .post('/api/lessons/fx-lesson-c/progress')
      .send({ timeSpentDeltaSec: 61 })
      .expect(400);
  });
});

describe('exercises', () => {
  it('returns a code exercise with empty state and locked solution', async () => {
    const r = await request(ctx.app).get('/api/exercises/fx-js-hello').expect(200);
    const body = ExerciseResponseSchema.parse(r.body);
    expect(body.questions).toEqual([]);
    expect(body.state).toMatchObject({
      status: 'not-started',
      attempts: 0,
      hintsRevealed: [],
      draftCode: null,
    });
    expect(body.state.solution.available).toBe(false);
  });

  it('returns quiz questions (variant by attempts) without answers', async () => {
    const r = await request(ctx.app).get('/api/exercises/fx-quiz-a').expect(200);
    const body = ExerciseResponseSchema.parse(r.body);
    expect(body.questions.map((q) => [q.id, q.variantIndex])).toEqual([
      ['fx-q-single', 0],
      ['fx-q-multi', 0],
      ['fx-q-fill', 0],
    ]);
    expect(JSON.stringify(r.body)).not.toMatch(/"correct"|"optionExplanations"/);
  });

  it('saves drafts', async () => {
    await request(ctx.app)
      .put('/api/exercises/fx-js-hello/draft')
      .send({ code: 'console.log("draft")' })
      .expect(200);
    const r = await request(ctx.app).get('/api/exercises/fx-js-hello').expect(200);
    expect(r.body.state.draftCode).toBe('console.log("draft")');
  });

  it('reveals hints one at a time, then refuses, then unlocks the solution with confirmation', async () => {
    const h1 = await request(ctx.app)
      .post('/api/exercises/fx-js-hello/hints/next')
      .send({})
      .expect(200);
    expect(h1.body).toEqual({
      hint: { index: 0, markdown: 'Use console.log.' },
      hintsRevealed: 1,
      hintCount: 2,
    });
    const h2 = await request(ctx.app)
      .post('/api/exercises/fx-js-hello/hints/next')
      .send({})
      .expect(200);
    expect(h2.body.hint.index).toBe(1);
    const none = await request(ctx.app)
      .post('/api/exercises/fx-js-hello/hints/next')
      .send({})
      .expect(409);
    expect(none.body.error.code).toBe('NO_MORE_HINTS');
    const state = await request(ctx.app).get('/api/exercises/fx-js-hello').expect(200);
    expect(state.body.state.solution).toMatchObject({
      available: true,
      requiresConfirmation: true,
    });
  });
});

describe('reference', () => {
  it('lists and returns pages', async () => {
    const list = await request(ctx.app).get('/api/reference').expect(200);
    expect(list.body.pages).toEqual([
      { slug: 'fx-reference', title: 'Fixture reference', summary: 'Reference used by tests.' },
    ]);
    const page = await request(ctx.app).get('/api/reference/fx-reference').expect(200);
    expect(page.body.page.markdown).toContain('Reference text.');
    await request(ctx.app).get('/api/reference/nope').expect(404);
  });
});

describe('persistence across app instances', () => {
  it('keeps progress when a new app is created on the same database', async () => {
    const { createApp } = await import('../src/app.ts');
    const app2 = createApp({
      db: ctx.db,
      curriculum: ctx.curriculum,
      runner: { run: async () => ({ kind: 'ok', logs: [], durationMs: 0, truncated: false }) },
      ...appPorts,
    });
    const r = await request(app2).get('/api/lessons/fx-lesson-a').expect(200);
    expect(r.body.progress.status).toBe('completed');
  });
});
