import type { Curriculum } from '@academy/curriculum';
import { CurriculumResponseSchema, type LessonStatus } from '@academy/shared';
import { Router } from 'express';
import type { AppDeps } from '../app.ts';

/** Prerequisite modules of `moduleId` whose lessons are not all completed. */
export function unmetPrerequisites(
  c: Curriculum,
  moduleId: string,
  statusOf: (lessonId: string) => LessonStatus,
): { id: string; title: string }[] {
  const mod = c.moduleById.get(moduleId);
  if (!mod) return [];
  return mod.prerequisiteModuleIds.flatMap((id) => {
    const pre = c.moduleById.get(id);
    if (!pre || pre.lessonIds.every((l) => statusOf(l) === 'completed')) return [];
    return [{ id: pre.id, title: pre.title }];
  });
}

export function curriculumRouter(deps: AppDeps): Router {
  const r = Router();

  r.get('/curriculum', async (_req, res) => {
    const c = deps.curriculum;
    const [progressRows, attempts] = await Promise.all([
      deps.db.lessonProgress.findMany(),
      deps.db.assessmentAttempt.findMany({ where: { submittedAt: { not: null } } }),
    ]);
    const statusByLesson = new Map(progressRows.map((p) => [p.lessonId, p.status as LessonStatus]));
    const statusOf = (lessonId: string): LessonStatus =>
      statusByLesson.get(lessonId) ?? 'not-started';

    const phases = c.phases.map((phase) => ({
      id: phase.id,
      order: phase.order,
      title: phase.title,
      summary: phase.summary,
      modules: c.modules
        .filter((m) => m.phaseId === phase.id)
        .map((m) => {
          const lessons = m.lessonIds.map((id) => {
            const l = c.lessonById.get(id)!;
            return {
              id: l.id,
              order: l.order,
              title: l.title,
              summary: l.summary,
              estimatedMinutes: l.estimatedMinutes,
              status: statusOf(l.id),
            };
          });
          const status: LessonStatus = lessons.every((l) => l.status === 'completed')
            ? 'completed'
            : lessons.some((l) => l.status !== 'not-started')
              ? 'in-progress'
              : 'not-started';
          const def = m.assessmentId ? c.assessmentById.get(m.assessmentId) : undefined;
          const mine = def ? attempts.filter((a) => a.assessmentId === def.id) : [];
          const scores = mine.flatMap((a) => (a.scorePercent === null ? [] : [a.scorePercent]));
          return {
            ...m,
            status,
            lessons,
            assessment: def
              ? {
                  id: def.id,
                  title: def.title,
                  passPercent: def.passPercent,
                  bestPercent: scores.length ? Math.max(...scores) : null,
                  passed: mine.some((a) => a.passed === true),
                }
              : null,
            unmetPrerequisites: unmetPrerequisites(c, m.id, statusOf),
          };
        }),
    }));

    res.json(CurriculumResponseSchema.parse({ contentVersion: c.version, phases }));
  });

  return r;
}
