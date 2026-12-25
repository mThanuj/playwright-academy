import type { ExerciseStatus, SolutionAvailability } from '@academy/shared';

export const SOLUTION_ATTEMPTS = 3;

export function solutionAvailability(p: {
  status: ExerciseStatus;
  attempts: number;
  hintsRevealed: number;
  hintCount: number;
}): SolutionAvailability {
  if (p.status === 'passed') {
    return {
      available: true,
      requiresConfirmation: false,
      reason: 'You solved this exercise, so the reference solution is unlocked.',
    };
  }
  if (p.attempts >= SOLUTION_ATTEMPTS) {
    return {
      available: true,
      requiresConfirmation: true,
      reason: `You have made ${p.attempts} attempts. The solution is available, but one more try often teaches more.`,
    };
  }
  if (p.hintsRevealed >= p.hintCount) {
    return {
      available: true,
      requiresConfirmation: true,
      reason:
        'You have seen every hint. The solution is available, but one more try often teaches more.',
    };
  }
  return {
    available: false,
    requiresConfirmation: false,
    reason: `The solution unlocks after you pass, after ${SOLUTION_ATTEMPTS} attempts (${p.attempts}/${SOLUTION_ATTEMPTS} so far), or after you reveal every hint (${p.hintsRevealed}/${p.hintCount}).`,
  };
}
