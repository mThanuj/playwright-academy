// Evaluation results built by calling the real grading code, so UI tests use exactly the strings
// the server sends (messages with `code spans`, error explanations, quiz feedback) and cannot
// drift from the backend.
import {
  evaluateCodeSubmission,
  evaluateQuizSubmission,
  explainSandboxOutcome,
} from '@academy/evaluation';
import type {
  CodeGrader,
  EvaluationResult,
  PublicJsExercise,
  PublicQuizExercise,
  QuestionDefinition,
  QuestionKey,
  ResultError,
} from '@academy/shared';

const exercise: PublicJsExercise = {
  kind: 'js-code',
  id: 'ex-hello',
  version: 1,
  title: 'Hello',
  prompt: 'Print a greeting.',
  difficulty: 1,
  competencyIds: ['c'],
  hintCount: 3,
  language: 'js',
  starterCode: '',
  acceptanceCriteria: [{ id: 'prints-greeting', text: 'Prints exactly: Hello, Playwright!' }],
};
const grader: CodeGrader = {
  exerciseId: 'ex-hello',
  cases: [
    {
      id: 'greeting',
      criterionId: 'prints-greeting',
      kind: 'stdout',
      description: 'greeting',
      expectedLines: ['Hello, Playwright!'],
      match: 'exact',
    },
  ],
};

/** The result of grading a program that printed `printed`, one entry per line. */
export function codeResult(printed: string[]): Promise<EvaluationResult> {
  return evaluateCodeSubmission({
    exercise,
    grader,
    code: 'x',
    runner: {
      run: async () => ({
        kind: 'ok',
        logs: printed.map((line) => ({ stream: 'stdout' as const, text: line })),
        durationMs: 1,
        truncated: false,
      }),
    },
  });
}

/** What the server sends for a syntax error on line 2. */
export function syntaxErrors(): ResultError[] {
  return explainSandboxOutcome({
    kind: 'syntax-error',
    logs: [],
    durationMs: 1,
    truncated: false,
    error: { name: 'SyntaxError', message: 'missing ) after argument list', line: 2 },
  });
}

const quizExercise: PublicQuizExercise = {
  kind: 'quiz',
  id: 'quiz-paths',
  version: 1,
  title: 'Paths',
  prompt: 'Answer.',
  difficulty: 1,
  competencyIds: ['c'],
  hintCount: 2,
  acceptanceCriteria: [{ id: 'answers', text: 'Answers' }],
  questionIds: ['q-single', 'q-fill'],
  passPercent: 100,
};
export const quizQuestionIds = ['q-single', 'q-fill'];
const questions: QuestionDefinition[] = [
  {
    id: 'q-single',
    version: 1,
    kind: 'single',
    competencyIds: ['c'],
    variants: [
      {
        prompt: 'Which command prints the folder you are in?',
        options: [
          { id: 'a', text: '`pwd`' },
          { id: 'b', text: '`ls`' },
        ],
      },
    ],
  },
  {
    id: 'q-fill',
    version: 1,
    kind: 'fill-in',
    competencyIds: ['c'],
    variants: [{ prompt: 'Type the command that runs `report.js` with Node.js.' }],
  },
];
const keys: QuestionKey[] = [
  {
    questionId: 'q-single',
    variants: [
      {
        correct: ['a'],
        optionExplanations: {
          b: '`ls` lists the files in the folder; it does not print its path.',
        },
        explanation: '`pwd` means "print working directory".',
      },
    ],
  },
  {
    questionId: 'q-fill',
    variants: [{ correct: ['node report.js'], explanation: 'Run it with `node report.js`.' }],
  },
];

/** The result of a two-question quiz: question 1 is a single choice (`a` is right), 2 is typed. */
export function quizResult(answers: string[][]): EvaluationResult {
  return evaluateQuizSubmission({
    exercise: quizExercise,
    questions,
    keys,
    answers: answers.map((answer, i) => ({
      questionId: questions[i]!.id,
      variantIndex: 0,
      answer,
    })),
  });
}
