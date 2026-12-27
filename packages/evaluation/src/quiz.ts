import type {
  EvaluationResult,
  PublicQuizExercise,
  QuestionDefinition,
  QuestionKey,
  QuizAnswer,
  RequirementResult,
} from '@academy/shared';

export class QuizInputError extends Error {}

export interface QuestionGrade {
  correct: boolean;
  feedback: string;
  explanation: string;
  /** Human-readable correct answer(s): option texts or the first accepted text. */
  correctAnswer: string[];
}

const looseText = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
/** Predict-output answers: case-sensitive; normalizes line endings, per-line outer spaces, repeated spaces, blank edges. */
const strictText = (s: string) =>
  s
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim().replace(/[ \t]+/g, ' '))
    .join('\n')
    .trim();

export function gradeQuestion(
  def: QuestionDefinition,
  key: QuestionKey,
  answer: QuizAnswer | undefined,
): QuestionGrade {
  const variantIndex = answer?.variantIndex ?? 0;
  const variant = def.variants[variantIndex];
  const keyVariant = key.variants[variantIndex];
  if (!variant || !keyVariant)
    throw new QuizInputError(`Question ${def.id} has no variant ${variantIndex}.`);

  const optionText = (id: string) => variant.options?.find((o) => o.id === id)?.text ?? id;
  const isChoice = def.kind === 'single' || def.kind === 'multi';
  const correctAnswer = isChoice ? keyVariant.correct.map(optionText) : [keyVariant.correct[0]!];

  if (!answer || answer.answer.length === 0 || answer.answer.every((a) => a.trim() === '')) {
    return {
      correct: false,
      feedback: "You didn't answer this question.",
      explanation: keyVariant.explanation,
      correctAnswer,
    };
  }

  if (isChoice) {
    const chosen = new Set(answer.answer);
    const wanted = new Set(keyVariant.correct);
    const correct = chosen.size === wanted.size && [...wanted].every((id) => chosen.has(id));
    if (correct)
      return { correct, feedback: 'Correct.', explanation: keyVariant.explanation, correctAnswer };
    const notes: string[] = [];
    for (const id of chosen)
      if (!wanted.has(id))
        notes.push(
          `You chose "${optionText(id)}": ${keyVariant.optionExplanations?.[id] ?? 'this is not correct.'}`,
        );
    for (const id of wanted)
      if (!chosen.has(id))
        notes.push(
          `You missed "${optionText(id)}": ${keyVariant.optionExplanations?.[id] ?? 'this is also correct.'}`,
        );
    return {
      correct,
      feedback: `Not yet. ${notes.join(' ')}`,
      explanation: keyVariant.explanation,
      correctAnswer,
    };
  }

  const normalize = def.kind === 'fill-in' ? looseText : strictText;
  const given = normalize(answer.answer[0] ?? '');
  const correct = keyVariant.correct.some((accepted) => normalize(accepted) === given);
  return {
    correct,
    feedback: correct ? 'Correct.' : `Not yet. You answered "${answer.answer[0]?.trim()}".`,
    explanation: keyVariant.explanation,
    correctAnswer,
  };
}

export function evaluateQuizSubmission(args: {
  exercise: PublicQuizExercise;
  questions: QuestionDefinition[];
  keys: QuestionKey[];
  answers: QuizAnswer[];
}): EvaluationResult {
  const { exercise, questions, keys, answers } = args;
  const requirements: RequirementResult[] = exercise.questionIds.map((questionId, i) => {
    const def = questions.find((q) => q.id === questionId);
    const key = keys.find((k) => k.questionId === questionId);
    if (!def || !key) throw new QuizInputError(`Unknown question ${questionId}.`);
    const answer = answers.find((a) => a.questionId === questionId);
    const grade = gradeQuestion(def, key, answer);
    const variant = def.variants[answer?.variantIndex ?? 0]!;
    const optionText = (id: string) => variant.options?.find((o) => o.id === id)?.text ?? id;
    const actual = answer
      ? (def.kind === 'single' || def.kind === 'multi'
          ? answer.answer.map(optionText)
          : answer.answer
        ).join(', ')
      : '';
    const prompt =
      variant.prompt.length > 80 ? `${variant.prompt.slice(0, 77)}...` : variant.prompt;
    return {
      criterionId: questionId,
      text: `Question ${i + 1}: ${prompt}`,
      status: grade.correct ? 'met' : 'not-met',
      message: `${grade.feedback} ${grade.explanation}`.trim(),
      expected: grade.correctAnswer.join(', '),
      actual,
    };
  });

  const earned = requirements.filter((r) => r.status === 'met').length;
  const possible = requirements.length;
  // Compare exact values: 6/7 is 85.7%, which is shown as 86% but must not pass a mark of 86.
  const passed = possible > 0 && 100 * earned >= exercise.passPercent * possible;
  const percent = Math.round((100 * earned) / possible);
  return {
    status: passed ? 'passed' : 'failed',
    score: { percent, breakdown: [{ category: 'correctness', earned, possible }] },
    requirements,
    errors: [],
    logs: [],
    findings: [],
    recommendations: [],
    limitations: [],
  };
}
