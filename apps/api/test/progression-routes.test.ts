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
    const reset = await request(ctx.app)
      .post('/api/learner/reset')
      .send({ confirm: 'RESET' })
      .expect(200);
    expect(reset.body).toEqual({ ok: true });
    const d = (await request(ctx.app).get('/api/dashboard')).body;
    expect(d.overall.lessonsCompleted).toBe(0);
    expect(d.learnerName).toBe('Sam');
  });
});
