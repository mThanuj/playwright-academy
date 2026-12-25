import type { Curriculum } from '@academy/curriculum';
import type { Lesson, Recommendation } from '@academy/shared';

/** The first lesson, in learning-path order, that teaches any of the given competencies. */
export function lessonForCompetencies(c: Curriculum, competencyIds: string[]): Lesson | undefined {
  const wanted = new Set(competencyIds);
  return c.lessons.find((l) => l.competencyIds.some((id) => wanted.has(id)));
}

/** After a failed exercise attempt, point the learner back to the lesson that contains it. */
export function recommendationsForFailure(c: Curriculum, exerciseId: string): Recommendation[] {
  const lessonId = c.lessonIdByExerciseId.get(exerciseId);
  const lesson = lessonId ? c.lessonById.get(lessonId) : undefined;
  if (!lesson) return [];
  return [
    {
      kind: 'lesson',
      id: lesson.id,
      title: lesson.title,
      reason: `Review "${lesson.title}", the lesson this exercise belongs to, then try again.`,
    },
  ];
}
