import type { Curriculum } from '@academy/curriculum';
import type { SubmissionSummary } from '@academy/shared';
import type { Submission } from '../generated/prisma/client.ts';

export function toSubmissionSummary(c: Curriculum, row: Submission): SubmissionSummary {
  return {
    id: row.id,
    exerciseId: row.exerciseId,
    exerciseTitle: c.exerciseById.get(row.exerciseId)?.title ?? row.exerciseId,
    lessonId: c.lessonIdByExerciseId.get(row.exerciseId) ?? null,
    source: row.source as SubmissionSummary['source'],
    status: row.status as SubmissionSummary['status'],
    scorePercent: row.scorePercent,
    createdAt: row.createdAt.toISOString(),
  };
}
