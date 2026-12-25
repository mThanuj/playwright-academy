import type { Curriculum, CurriculumAssessment, ExerciseDefinition } from '@academy/curriculum';
import type { Lesson } from '@academy/shared';
import { notFound } from './errors.ts';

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
export function requireAssessment(c: Curriculum, id: string): CurriculumAssessment {
  const a = c.assessmentById.get(id);
  if (!a) throw notFound(`an assessment called "${id}"`);
  return a;
}
