import {
  AssessmentResultResponseSchema,
  type ExerciseStatus,
  type LessonStatus,
} from '@academy/shared';
import type { PrismaClient } from '../db.ts';

export interface ProgressFacts {
  lessons: Map<string, { status: LessonStatus; updatedAt: Date }>;
  exercises: Map<string, { status: ExerciseStatus; attempts: number; failedAttempts: number }>;
  assessments: Map<
    string,
    { passed: boolean; bestPercent: number | null; latestFailedCompetencies: string[] }
  >;
}

function failedCompetencies(result: string | null): string[] {
  if (!result) return [];
  let json: unknown;
  try {
    json = JSON.parse(result);
  } catch {
    return [];
  }
  const parsed = AssessmentResultResponseSchema.safeParse(json);
  if (!parsed.success) return [];
  return [...new Set(parsed.data.items.filter((i) => !i.correct).flatMap((i) => i.competencyIds))];
}

export async function loadProgressFacts(db: PrismaClient): Promise<ProgressFacts> {
  const [lessonRows, exerciseRows, attempts] = await Promise.all([
    db.lessonProgress.findMany(),
    db.exerciseProgress.findMany(),
    db.assessmentAttempt.findMany({
      where: { submittedAt: { not: null } },
      orderBy: { submittedAt: 'asc' },
    }),
  ]);

  const assessments: ProgressFacts['assessments'] = new Map();
  for (const a of attempts) {
    const prev = assessments.get(a.assessmentId);
    const scores = [prev?.bestPercent, a.scorePercent].filter((s): s is number => s != null);
    assessments.set(a.assessmentId, {
      passed: (prev?.passed ?? false) || a.passed === true,
      bestPercent: scores.length ? Math.max(...scores) : null,
      // Attempts arrive oldest first, so the last one seen is the latest.
      latestFailedCompetencies: a.passed === true ? [] : failedCompetencies(a.result),
    });
  }

  return {
    lessons: new Map(
      lessonRows.map((r) => [
        r.lessonId,
        { status: r.status as LessonStatus, updatedAt: r.updatedAt },
      ]),
    ),
    exercises: new Map(
      exerciseRows.map((r) => [
        r.exerciseId,
        {
          status: r.status as ExerciseStatus,
          attempts: r.attempts,
          failedAttempts: r.failedAttempts,
        },
      ]),
    ),
    assessments,
  };
}
