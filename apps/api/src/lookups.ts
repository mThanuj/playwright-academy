import type { Curriculum, CurriculumAssessment, ExerciseDefinition } from '@academy/curriculum';
import type { Lesson } from '@academy/shared';
import { HttpError, notFound } from './errors.ts';

export function requireLesson(c: Curriculum, id: string): Lesson {
  const l = c.lessonById.get(id);
  if (!l) throw notFound(`a lesson called "${id}"`);
  return l;
}
export function requireExercise(c: Curriculum, id: string): ExerciseDefinition {
  const e = c.exerciseById.get(id);
  if (!e) throw notFound(`an exercise called "${id}"`);
  return e;
}
/**
 * An exercise that a lesson embeds. Use this for every lesson exercise endpoint (state, draft,
 * hints, submissions, solution). Assessment-only exercises are practised and graded only through
 * their assessment, so these endpoints treat them as missing. The curriculum validator guarantees
 * that an exercise in no lesson is in an assessment.
 */
export function requireLessonExercise(c: Curriculum, id: string): ExerciseDefinition {
  const e = requireExercise(c, id);
  if (!c.lessonIdByExerciseId.has(e.id)) {
    throw new HttpError(
      404,
      'NOT_FOUND',
      'That exercise is part of an assessment. Open the assessment to try it.',
    );
  }
  return e;
}
export function requireAssessment(c: Curriculum, id: string): CurriculumAssessment {
  const a = c.assessmentById.get(id);
  if (!a) throw notFound(`an assessment called "${id}"`);
  return a;
}
