import type { ContentSource } from '../src/schema.ts';
import { foundationsCompetencies } from './phases/01-foundations/competencies.ts';
import { gettingStartedExercises } from './phases/01-foundations/modules/01-getting-started/exercises.ts';
import { gettingStartedModule } from './phases/01-foundations/modules/01-getting-started/module.ts';
import { gettingStartedQuestions } from './phases/01-foundations/modules/01-getting-started/questions.ts';
import { foundationsPhase } from './phases/01-foundations/phase.ts';
import { referencePages } from './reference/index.ts';

/** PUBLIC content: everything here may be shown to the learner (answer keys live in grading.ts). */
export const content: ContentSource = {
  phases: [foundationsPhase],
  competencies: [...foundationsCompetencies],
  modules: [gettingStartedModule],
  exercises: [...gettingStartedExercises],
  questions: [...gettingStartedQuestions],
  referencePages: [...referencePages],
};
