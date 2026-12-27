import type { AssessmentStartResponse } from '@academy/shared';
import { z } from 'zod';
import type { ApiError } from '../../api/client.ts';

type Answers = Record<string, string[]>;
type Code = Record<string, string>;

const isBlank = (answer: string[] | undefined) => (answer ?? []).every((a) => a.trim() === '');
const isStarter = (code: string | undefined, starter: string) =>
  (code ?? starter).trim() === starter.trim();

/** Questions with no answer plus coding tasks still at their starter code. */
export function countUnanswered(
  attempt: AssessmentStartResponse,
  answers: Answers,
  code: Code,
): number {
  const questions = attempt.questions.filter((q) => isBlank(answers[q.id])).length;
  const tasks = attempt.exercises.filter((e) => isStarter(code[e.id], e.starterCode)).length;
  return questions + tasks;
}

/** True once the learner has answered something that leaving the attempt would throw away. */
export function hasUnsavedAnswers(
  attempt: AssessmentStartResponse,
  answers: Answers,
  code: Code,
): boolean {
  return (
    attempt.questions.some((q) => !isBlank(answers[q.id])) ||
    attempt.exercises.some((e) => !isStarter(code[e.id], e.starterCode))
  );
}

/** In-app navigation leaves the attempt when it goes to another page (not just a new hash). */
export function leavesPage(args: {
  currentLocation: { pathname: string };
  nextLocation: { pathname: string };
}): boolean {
  return args.currentLocation.pathname !== args.nextLocation.pathname;
}

const NotSubmittedDetails = z.object({ assessmentId: z.string().min(1) });

/** The assessment named in a NOT_SUBMITTED error, if the server sent it. */
export function notSubmittedAssessmentId(error: ApiError): string | undefined {
  if (error.code !== 'NOT_SUBMITTED') return undefined;
  const parsed = NotSubmittedDetails.safeParse(error.details);
  return parsed.success ? parsed.data.assessmentId : undefined;
}
