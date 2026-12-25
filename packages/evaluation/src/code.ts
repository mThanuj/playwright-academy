import type {
  CodeGrader,
  CodeRunner,
  EvaluationResult,
  PublicJsExercise,
  RequirementResult,
} from '@academy/shared';
import { explainSandboxOutcome } from './explain.ts';
import { stdoutLines, toResultLogs } from './logs.ts';
import { checkStdoutCase } from './stdout.ts';

const LIMITATION =
  'This exercise checks what your program prints. It does not judge code style yet.';

export async function evaluateCodeSubmission(args: {
  exercise: PublicJsExercise;
  grader: CodeGrader;
  code: string;
  runner: CodeRunner;
}): Promise<EvaluationResult> {
  const { exercise, grader, code, runner } = args;
  const outcome = await runner.run(code);
  const errors = explainSandboxOutcome(outcome);
  const logs = toResultLogs(outcome);
  const ran = outcome.kind === 'ok' || outcome.kind === 'runtime-error';
  const lines = stdoutLines(outcome);

  const requirements: RequirementResult[] = exercise.acceptanceCriteria.map((criterion) => {
    if (!ran) {
      return {
        criterionId: criterion.id,
        text: criterion.text,
        status: 'not-evaluated',
        message:
          'Your program did not finish running, so this could not be checked. Fix the error shown above first.',
      };
    }
    const checks = grader.cases
      .filter((c) => c.criterionId === criterion.id)
      .map((c) => checkStdoutCase(c, lines));
    const failed = checks.find((c) => !c.met);
    const shown = failed ?? checks[0];
    const base: RequirementResult = {
      criterionId: criterion.id,
      text: criterion.text,
      status: failed ? 'not-met' : 'met',
      message: failed ? failed.message : 'Done.',
    };
    return shown ? { ...base, expected: shown.expected, actual: shown.actual } : base;
  });

  const earned = requirements.filter((r) => r.status === 'met').length;
  const possible = requirements.length;
  const allMet = earned === possible;
  const status =
    outcome.kind === 'internal-error'
      ? 'error'
      : outcome.kind === 'ok' && allMet
        ? 'passed'
        : 'failed';

  return {
    status,
    score: {
      percent: possible === 0 ? 0 : Math.round((100 * earned) / possible),
      breakdown: [{ category: 'correctness', earned, possible }],
    },
    requirements,
    errors,
    logs,
    findings: [],
    recommendations: [],
    limitations: [LIMITATION],
  };
}
