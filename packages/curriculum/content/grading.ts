import type { GradingSource } from '../src/schema.ts';
import {
  gettingStartedGraders,
  gettingStartedQuestionKeys,
} from './phases/01-foundations/modules/01-getting-started/grading.ts';

/** PRIVATE: graders and answer keys. Never send this to the browser. */
export const grading: GradingSource = {
  graders: [...gettingStartedGraders],
  questionKeys: [...gettingStartedQuestionKeys],
};
