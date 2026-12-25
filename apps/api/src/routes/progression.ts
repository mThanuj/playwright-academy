import {
  DashboardResponseSchema,
  LearnerResetRequestSchema,
  LearnerResponseSchema,
  LearnerUpdateSchema,
  type LessonStatus,
  type SubmissionSummary,
} from '@academy/shared';
import { Router } from 'express';
import type { AppDeps } from '../app.ts';
import { parseBody } from '../errors.ts';
import { ensureLearner } from '../progress.ts';
import { loadProgressFacts } from '../progression/facts.ts';
import {
  competencyLevels,
  continueLesson,
  recommendations,
  weakAreas,
} from '../progression/mastery.ts';

export function progressionRouter(deps: AppDeps): Router {
  const r = Router();
  const c = deps.curriculum;
  const learnerDto = (l: { name: string; createdAt: Date }) =>
    LearnerResponseSchema.parse({ name: l.name, createdAt: l.createdAt.toISOString() });

  r.get('/dashboard', async (_req, res) => {
    const learner = await ensureLearner(deps.db);
    const [f, recent] = await Promise.all([
      loadProgressFacts(deps.db),
      deps.db.submission.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
    ]);
    const statusOf = (id: string): LessonStatus => f.lessons.get(id)?.status ?? 'not-started';

    const lessonsCompleted = c.lessons.filter((l) => statusOf(l.id) === 'completed').length;
    const embedded = [...c.lessonIdByExerciseId.keys()];
    const continueId = continueLesson(c, f);
    const continueDef = continueId ? c.lessonById.get(continueId) : undefined;
    const levels = competencyLevels(c, f);

    const recentSubmissions: SubmissionSummary[] = recent.map((s) => ({
      id: s.id,
      exerciseId: s.exerciseId,
      exerciseTitle: c.exerciseById.get(s.exerciseId)?.title ?? s.exerciseId,
      lessonId: c.lessonIdByExerciseId.get(s.exerciseId) ?? null,
      source: s.source as SubmissionSummary['source'],
      status: s.status as SubmissionSummary['status'],
      scorePercent: s.scorePercent,
      createdAt: s.createdAt.toISOString(),
    }));

    const body = DashboardResponseSchema.parse({
      learnerName: learner.name,
      overall: {
        lessonsCompleted,
        lessonsTotal: c.lessons.length,
        exercisesPassed: embedded.filter((id) => f.exercises.get(id)?.status === 'passed').length,
        exercisesTotal: embedded.length,
        percent: c.lessons.length ? Math.round((100 * lessonsCompleted) / c.lessons.length) : 0,
      },
      continueLesson: continueDef
        ? {
            lessonId: continueDef.id,
            title: continueDef.title,
            moduleTitle: c.moduleById.get(continueDef.moduleId)!.title,
            status: statusOf(continueDef.id),
          }
        : null,
      recommendations: recommendations(c, f),
      competencies: c.competencies.map((k) => ({
        id: k.id,
        title: k.title,
        level: levels.get(k.id)!,
      })),
      weakAreas: weakAreas(c, f).map((w) => ({
        ...w,
        title: c.competencyById.get(w.competencyId)?.title ?? w.competencyId,
      })),
      recentSubmissions,
      upcomingAssessments: c.assessments
        .filter((a) => f.assessments.get(a.id)?.passed !== true)
        .map((a) => {
          const mod = c.moduleById.get(a.moduleId)!;
          return {
            id: a.id,
            title: a.title,
            moduleTitle: mod.title,
            ready: mod.lessonIds.every((id) => statusOf(id) === 'completed'),
            bestPercent: f.assessments.get(a.id)?.bestPercent ?? null,
          };
        }),
    });
    res.json(body);
  });

  r.get('/learner', async (_req, res) => {
    res.json(learnerDto(await ensureLearner(deps.db)));
  });

  r.patch('/learner', async (req, res) => {
    const body = parseBody(LearnerUpdateSchema, req.body);
    await ensureLearner(deps.db);
    res.json(learnerDto(await deps.db.learner.update({ where: { id: 1 }, data: body })));
  });

  r.post('/learner/reset', async (req, res) => {
    parseBody(LearnerResetRequestSchema, req.body);
    await deps.db.$transaction([
      deps.db.lessonProgress.deleteMany(),
      deps.db.exerciseProgress.deleteMany(),
      deps.db.submission.deleteMany(),
      deps.db.assessmentAttempt.deleteMany(),
    ]);
    res.json({ ok: true });
  });

  return r;
}
