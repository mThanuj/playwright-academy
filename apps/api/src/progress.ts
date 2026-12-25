import type { Curriculum } from '@academy/curriculum';
import type {
  ExerciseStateDto,
  ExerciseStatus,
  LessonProgressDto,
  LessonStatus,
} from '@academy/shared';
import type { PrismaClient } from './db.ts';
import { requireExercise } from './lookups.ts';
import { solutionAvailability } from './solution-policy.ts';

export async function ensureLearner(db: PrismaClient) {
  return db.learner.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
}

export async function lessonProgressDto(
  db: PrismaClient,
  lessonId: string,
): Promise<LessonProgressDto> {
  const row = await db.lessonProgress.findUnique({ where: { lessonId } });
  return {
    lessonId,
    status: (row?.status ?? 'not-started') as LessonStatus,
    lastStepIndex: row?.lastStepIndex ?? 0,
    timeSpentSec: row?.timeSpentSec ?? 0,
    completedAt: row?.completedAt?.toISOString() ?? null,
  };
}

export async function exerciseStateDto(
  db: PrismaClient,
  c: Curriculum,
  exerciseId: string,
): Promise<ExerciseStateDto> {
  const def = requireExercise(c, exerciseId);
  const row = await db.exerciseProgress.findUnique({ where: { exerciseId } });
  const status = (row?.status ?? 'not-started') as ExerciseStatus;
  const attempts = row?.attempts ?? 0;
  const hintsRevealed = Math.min(row?.hintsRevealed ?? 0, def.hints.length);
  return {
    exerciseId,
    status,
    attempts,
    hintsRevealed: def.hints
      .slice(0, hintsRevealed)
      .map((markdown, index) => ({ index, markdown })),
    draftCode: row?.draftCode ?? null,
    bestScore: row?.bestScore ?? null,
    solution: solutionAvailability({
      status,
      attempts,
      hintsRevealed,
      hintCount: def.hints.length,
    }),
  };
}

export function quizVariantIndex(attempts: number, variantCount: number): number {
  return attempts % variantCount;
}
