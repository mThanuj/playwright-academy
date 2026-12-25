import type { CodeRunner, QuizAnswer } from '@academy/shared';
import { evaluateCodeSubmission, evaluateQuizSubmission, gradeQuestion } from '@academy/evaluation';
import type { Curriculum } from './load.ts';
import { toPublicExercise } from './public.ts';

/** Executes content: reference solutions must pass, starters must fail, answer keys must grade as correct. */
export async function verifyCurriculum(c: Curriculum, runner: CodeRunner): Promise<string[]> {
  const problems: string[] = [];
  await Promise.all(
    c.exercises.map(async (ex) => {
      if (ex.kind !== 'js-code') return;
      const exercise = toPublicExercise(ex);
      if (exercise.kind !== 'js-code') return;
      const grader = c.graderByExerciseId.get(ex.id)!;
      const reference = await evaluateCodeSubmission({
        exercise,
        grader,
        code: ex.referenceSolution.code,
        runner,
      });
      if (reference.status !== 'passed') {
        const why =
          reference.errors[0]?.message ??
          reference.requirements.find((r) => r.status !== 'met')?.message ??
          reference.status;
        problems.push(`Reference solution for "${ex.id}" does not pass its grader: ${why}`);
      }
      const starter = await evaluateCodeSubmission({
        exercise,
        grader,
        code: ex.starterCode,
        runner,
      });
      if (starter.status === 'passed')
        problems.push(
          `Starter code for "${ex.id}" already passes its grader, so the exercise teaches nothing.`,
        );
    }),
  );

  for (const q of c.questionById.values()) {
    const key = c.keyByQuestionId.get(q.id)!;
    key.variants.forEach((kv, v) => {
      const answer: QuizAnswer = {
        questionId: q.id,
        variantIndex: v,
        answer: q.kind === 'single' || q.kind === 'multi' ? kv.correct : [kv.correct[0]!],
      };
      if (!gradeQuestion(q, key, answer).correct)
        problems.push(
          `Answer key for question "${q.id}" variant ${v} is not accepted by the grader.`,
        );
    });
  }

  for (const ex of c.exercises) {
    if (ex.kind !== 'quiz') continue;
    const exercise = toPublicExercise(ex);
    if (exercise.kind !== 'quiz') continue;
    const questions = ex.questionIds.map((id) => c.questionById.get(id)!);
    const keys = ex.questionIds.map((id) => c.keyByQuestionId.get(id)!);
    const answers = questions.map((q, i) => ({
      questionId: q.id,
      variantIndex: 0,
      answer:
        q.kind === 'single' || q.kind === 'multi'
          ? keys[i]!.variants[0]!.correct
          : [keys[i]!.variants[0]!.correct[0]!],
    }));
    const r = evaluateQuizSubmission({ exercise, questions, keys, answers });
    if (r.score.percent !== 100)
      problems.push(`Answer key for quiz "${ex.id}" does not score 100%.`);
  }
  return problems.sort();
}
