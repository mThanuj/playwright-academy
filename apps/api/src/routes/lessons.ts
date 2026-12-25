import { toPublicExercise } from '@academy/curriculum';
import { LessonProgressUpdateSchema, type LessonStatus } from '@academy/shared';
import { Router } from 'express';
import type { AppDeps } from '../app.ts';
import { parseBody } from '../errors.ts';
import { requireLesson } from '../lookups.ts';
import { ensureLearner, lessonProgressDto } from '../progress.ts';
import { unmetPrerequisites } from './curriculum.ts';

export function lessonsRouter(deps: AppDeps): Router {
  const r = Router();
  const c = deps.curriculum;

  r.get('/lessons/:lessonId', async (req, res) => {
    const lesson = requireLesson(c, req.params.lessonId);
    const mod = c.moduleById.get(lesson.moduleId)!;

    const exerciseIds = [
      ...new Set(
        lesson.steps.flatMap((s) =>
          s.blocks.flatMap((b) => (b.type === 'exercise' ? [b.exerciseId] : [])),
        ),
      ),
    ];
    const exercises = exerciseIds.flatMap((id) => {
      const def = c.exerciseById.get(id);
      return def ? [toPublicExercise(def)] : [];
    });

    const rows = await deps.db.lessonProgress.findMany();
    const statusByLesson = new Map(rows.map((p) => [p.lessonId, p.status as LessonStatus]));
    const index = c.lessons.findIndex((l) => l.id === lesson.id);

    res.json({
      lesson,
      module: { id: mod.id, title: mod.title },
      progress: await lessonProgressDto(deps.db, lesson.id),
      exercises,
      unmetPrerequisites: unmetPrerequisites(
        c,
        mod.id,
        (id) => statusByLesson.get(id) ?? 'not-started',
      ),
      previousLessonId: c.lessons[index - 1]?.id ?? null,
      nextLessonId: c.lessons[index + 1]?.id ?? null,
    });
  });

  r.post('/lessons/:lessonId/progress', async (req, res) => {
    const lesson = requireLesson(c, req.params.lessonId);
    const body = parseBody(LessonProgressUpdateSchema, req.body);
    await ensureLearner(deps.db);

    const now = (deps.now ?? (() => new Date()))();
    const existing = await deps.db.lessonProgress.findUnique({ where: { lessonId: lesson.id } });
    const alreadyCompleted = existing?.status === 'completed';

    let status = existing?.status ?? 'not-started';
    let startedAt = existing?.startedAt ?? null;
    let completedAt = existing?.completedAt ?? null;
    if (body.status === 'in-progress' && !alreadyCompleted) {
      status = 'in-progress';
      startedAt ??= now;
    } else if (body.status === 'completed') {
      status = 'completed';
      completedAt ??= now;
      startedAt ??= now;
    }

    const lastStepIndex =
      body.lastStepIndex === undefined
        ? (existing?.lastStepIndex ?? 0)
        : Math.min(body.lastStepIndex, lesson.steps.length - 1);
    const timeSpentSec = (existing?.timeSpentSec ?? 0) + (body.timeSpentDeltaSec ?? 0);

    await deps.db.lessonProgress.upsert({
      where: { lessonId: lesson.id },
      create: { lessonId: lesson.id, status, lastStepIndex, timeSpentSec, startedAt, completedAt },
      update: { status, lastStepIndex, timeSpentSec, startedAt, completedAt },
    });
    res.json(await lessonProgressDto(deps.db, lesson.id));
  });

  return r;
}
