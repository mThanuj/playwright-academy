# Task 3: Evaluation package

**Goal:** `@academy/evaluation` turns a sandbox outcome or quiz answers into an `EvaluationResult`
with requirement-level, beginner-friendly feedback. Pure logic: no processes, no DB.

**Files:**

- Create: `packages/evaluation/src/{index.ts,explain.ts,stdout.ts,code.ts,quiz.ts,logs.ts}`, `packages/evaluation/vitest.config.ts`
- Test: `packages/evaluation/test/{explain.test.ts,stdout.test.ts,code.test.ts,quiz.test.ts}`

**Interfaces:**

- Consumes (from `@academy/shared`): `SandboxOutcome`, `CodeRunner`, `CodeGrader`, `StdoutCase`,
  `PublicJsExercise`, `PublicQuizExercise`, `QuestionDefinition`, `QuestionKey`, `QuizAnswer`,
  `EvaluationResult`, `RequirementResult`, `ResultError`, `ResultLog`.
- Produces:
  ```ts
  export function explainError(name: string, message: string): string;
  export function explainSandboxOutcome(outcome: SandboxOutcome, timeoutMs?: number): ResultError[];
  export function toResultLogs(outcome: SandboxOutcome): ResultLog[];
  export function stdoutLines(outcome: SandboxOutcome): string[];
  export function checkStdoutCase(
    c: StdoutCase,
    lines: string[],
  ): { met: boolean; message: string; expected: string; actual: string };
  export function evaluateCodeSubmission(args: {
    exercise: PublicJsExercise;
    grader: CodeGrader;
    code: string;
    runner: CodeRunner;
  }): Promise<EvaluationResult>;
  export interface QuestionGrade {
    correct: boolean;
    feedback: string;
    explanation: string;
    correctAnswer: string[];
  }
  export class QuizInputError extends Error {}
  export function gradeQuestion(
    def: QuestionDefinition,
    key: QuestionKey,
    answer: QuizAnswer | undefined,
  ): QuestionGrade;
  export function evaluateQuizSubmission(args: {
    exercise: PublicQuizExercise;
    questions: QuestionDefinition[];
    keys: QuestionKey[];
    answers: QuizAnswer[];
  }): EvaluationResult;
  ```

---

- [ ] **Step 1: Write failing tests**

`packages/evaluation/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { name: 'evaluation', include: ['test/**/*.test.ts'] } });
```

`packages/evaluation/test/explain.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { explainError, explainSandboxOutcome } from '../src/index.ts';

describe('explainError', () => {
  it('explains an undefined name and mentions quotes and capitals', () => {
    const text = explainError('ReferenceError', 'consol is not defined');
    expect(text).toContain('`consol`');
    expect(text).toMatch(/quotes/);
    expect(text).toMatch(/capital/);
  });
  it('explains an unclosed bracket', () => {
    expect(explainError('SyntaxError', 'missing ) after argument list')).toMatch(/\(/);
  });
  it('explains an unexpected end of input', () => {
    expect(explainError('SyntaxError', 'Unexpected end of input')).toMatch(/closed/);
  });
  it('explains a stray or mismatched quote', () => {
    expect(explainError('SyntaxError', 'Invalid or unexpected token')).toMatch(/quote/);
  });
  it('explains calling something that is not a function', () => {
    expect(explainError('TypeError', 'console.lg is not a function')).toContain('`console.lg`');
  });
  it('explains disabled eval', () => {
    expect(
      explainError('EvalError', 'Code generation from strings disallowed for this context'),
    ).toMatch(/eval/);
  });
  it('falls back to a generic explanation', () => {
    expect(explainError('RangeError', 'Invalid array length')).toMatch(/RangeError/);
  });
});

describe('explainSandboxOutcome', () => {
  const base = { logs: [], durationMs: 10, truncated: false };
  it('returns nothing for ok', () => {
    expect(explainSandboxOutcome({ kind: 'ok', ...base })).toEqual([]);
  });
  it('explains a timeout with the limit in seconds', () => {
    const [e] = explainSandboxOutcome({ kind: 'timeout', ...base }, 3000);
    expect(e?.kind).toBe('timeout');
    expect(e?.explanation).toMatch(/3 seconds/);
    expect(e?.explanation).toMatch(/loop/);
  });
  it('explains memory and output limits', () => {
    expect(explainSandboxOutcome({ kind: 'memory-limit', ...base })[0]?.explanation).toMatch(
      /memory/,
    );
    expect(explainSandboxOutcome({ kind: 'output-limit', ...base })[0]?.explanation).toMatch(
      /printed/,
    );
  });
  it('includes the line for syntax and runtime errors', () => {
    const [e] = explainSandboxOutcome({
      kind: 'syntax-error',
      ...base,
      error: { name: 'SyntaxError', message: 'Unexpected end of input', line: 4 },
    });
    expect(e).toMatchObject({
      kind: 'syntax-error',
      message: 'SyntaxError: Unexpected end of input',
      line: 4,
    });
  });
  it('blames the platform, not the learner, for internal errors', () => {
    const [e] = explainSandboxOutcome({
      kind: 'internal-error',
      ...base,
      internalMessage: 'spawn failed',
    });
    expect(e?.explanation).toMatch(/not caused by your code/);
  });
});
```

`packages/evaluation/test/stdout.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { StdoutCase } from '@academy/shared';
import { checkStdoutCase, stdoutLines } from '../src/index.ts';

const exact = (expectedLines: string[], extra: Partial<StdoutCase> = {}): StdoutCase => ({
  id: 'case-1',
  criterionId: 'crit-1',
  kind: 'stdout',
  description: 'd',
  expectedLines,
  match: 'exact',
  ...extra,
});

describe('stdoutLines', () => {
  it('splits multi-line logs, trims line ends, drops trailing blank lines, ignores stderr', () => {
    const lines = stdoutLines({
      kind: 'ok',
      durationMs: 1,
      truncated: false,
      logs: [
        { stream: 'stdout', text: 'a  \nb' },
        { stream: 'stderr', text: 'err' },
        { stream: 'stdout', text: '' },
      ],
    });
    expect(lines).toEqual(['a', 'b']);
  });
});

describe('checkStdoutCase exact', () => {
  it('passes on identical output', () => {
    expect(checkStdoutCase(exact(['Hello']), ['Hello']).met).toBe(true);
  });
  it('says when nothing was printed', () => {
    const r = checkStdoutCase(exact(['Hello']), []);
    expect(r.met).toBe(false);
    expect(r.message).toMatch(/didn't print anything/);
    expect(r.message).toMatch(/console\.log/);
  });
  it('names the first different line and hints about capital letters', () => {
    const r = checkStdoutCase(exact(['Test Report', 'Status: PASSED']), [
      'Test Report',
      'Status: passed',
    ]);
    expect(r.met).toBe(false);
    expect(r.message).toMatch(/Line 2/);
    expect(r.message).toMatch(/capital letters/);
    expect(r.expected).toBe('Test Report\nStatus: PASSED');
    expect(r.actual).toBe('Test Report\nStatus: passed');
  });
  it('hints about spaces', () => {
    expect(checkStdoutCase(exact(['a b']), ['a  b']).message).toMatch(/spaces/);
  });
  it('reports missing lines', () => {
    expect(checkStdoutCase(exact(['a', 'b']), ['a']).message).toMatch(
      /printed 1 line.*2 were expected.*`b`/s,
    );
  });
  it('reports extra lines', () => {
    expect(checkStdoutCase(exact(['a']), ['a', 'zzz']).message).toMatch(/extra.*`zzz`/s);
  });
  it('supports ignoreCase', () => {
    expect(checkStdoutCase(exact(['PASSED'], { ignoreCase: true }), ['passed']).met).toBe(true);
  });
});

describe('checkStdoutCase includes-lines', () => {
  const c: StdoutCase = {
    id: 'c',
    criterionId: 'k',
    kind: 'stdout',
    description: 'd',
    expectedLines: ['b', 'd'],
    match: 'includes-lines',
  };
  it('passes when lines appear in order among others', () => {
    expect(checkStdoutCase(c, ['a', 'b', 'c', 'd']).met).toBe(true);
  });
  it('fails when order is wrong', () => {
    const r = checkStdoutCase(c, ['d', 'b']);
    expect(r.met).toBe(false);
    expect(r.message).toMatch(/`d`/);
  });
});
```

`packages/evaluation/test/code.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { CodeGrader, CodeRunner, PublicJsExercise, SandboxOutcome } from '@academy/shared';
import { evaluateCodeSubmission } from '../src/index.ts';

const exercise: PublicJsExercise = {
  kind: 'js-code',
  id: 'ex-hello',
  version: 1,
  title: 'Hello',
  prompt: 'Print',
  difficulty: 1,
  competencyIds: ['c'],
  hintCount: 2,
  language: 'js',
  starterCode: '',
  acceptanceCriteria: [
    { id: 'prints-greeting', text: 'Prints Hello' },
    { id: 'prints-name', text: 'Prints the name' },
  ],
};
const grader: CodeGrader = {
  exerciseId: 'ex-hello',
  cases: [
    {
      id: 'greeting',
      criterionId: 'prints-greeting',
      kind: 'stdout',
      description: 'greeting',
      expectedLines: ['Hello'],
      match: 'includes-lines',
    },
    {
      id: 'name',
      criterionId: 'prints-name',
      kind: 'stdout',
      description: 'name',
      expectedLines: ['Ada'],
      match: 'includes-lines',
    },
  ],
};
const runnerReturning = (outcome: Partial<SandboxOutcome>): CodeRunner => ({
  run: async () => ({ kind: 'ok', logs: [], durationMs: 5, truncated: false, ...outcome }),
});
const out = (...lines: string[]) => lines.map((text) => ({ stream: 'stdout' as const, text }));

describe('evaluateCodeSubmission', () => {
  it('passes when every criterion is met', async () => {
    const r = await evaluateCodeSubmission({
      exercise,
      grader,
      code: 'x',
      runner: runnerReturning({ logs: out('Hello', 'Ada') }),
    });
    expect(r.status).toBe('passed');
    expect(r.score).toEqual({
      percent: 100,
      breakdown: [{ category: 'correctness', earned: 2, possible: 2 }],
    });
    expect(r.requirements.map((q) => q.status)).toEqual(['met', 'met']);
    expect(r.limitations.length).toBeGreaterThan(0);
  });

  it('gives partial credit and explains the unmet criterion', async () => {
    const r = await evaluateCodeSubmission({
      exercise,
      grader,
      code: 'x',
      runner: runnerReturning({ logs: out('Hello') }),
    });
    expect(r.status).toBe('failed');
    expect(r.score.percent).toBe(50);
    expect(r.requirements[1]).toMatchObject({
      criterionId: 'prints-name',
      status: 'not-met',
      text: 'Prints the name',
    });
  });

  it('marks requirements not-evaluated when the code cannot run', async () => {
    const r = await evaluateCodeSubmission({
      exercise,
      grader,
      code: 'x',
      runner: runnerReturning({
        kind: 'syntax-error',
        error: { name: 'SyntaxError', message: 'Unexpected end of input', line: 1 },
      }),
    });
    expect(r.status).toBe('failed');
    expect(r.score.percent).toBe(0);
    expect(r.requirements.every((q) => q.status === 'not-evaluated')).toBe(true);
    expect(r.errors[0]?.kind).toBe('syntax-error');
  });

  it('fails a runtime error even if output matched, and keeps the output', async () => {
    const r = await evaluateCodeSubmission({
      exercise,
      grader,
      code: 'x',
      runner: runnerReturning({
        kind: 'runtime-error',
        logs: out('Hello', 'Ada'),
        error: { name: 'TypeError', message: 'x is not a function', line: 3 },
      }),
    });
    expect(r.status).toBe('failed');
    expect(r.requirements.map((q) => q.status)).toEqual(['met', 'met']);
    expect(r.logs.map((l) => l.text)).toEqual(['Hello', 'Ada']);
    expect(r.errors[0]?.line).toBe(3);
  });

  it('uses status "error" only for platform failures', async () => {
    const r = await evaluateCodeSubmission({
      exercise,
      grader,
      code: 'x',
      runner: runnerReturning({ kind: 'internal-error', internalMessage: 'boom' }),
    });
    expect(r.status).toBe('error');
  });

  it('marks the last log truncated when output was cut', async () => {
    const r = await evaluateCodeSubmission({
      exercise,
      grader,
      code: 'x',
      runner: runnerReturning({ kind: 'output-limit', logs: out('a', 'b'), truncated: true }),
    });
    expect(r.logs.at(-1)?.truncated).toBe(true);
  });
});
```

`packages/evaluation/test/quiz.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { PublicQuizExercise, QuestionDefinition, QuestionKey } from '@academy/shared';
import { QuizInputError, evaluateQuizSubmission, gradeQuestion } from '../src/index.ts';

const single: QuestionDefinition = {
  id: 'q-single',
  version: 1,
  kind: 'single',
  competencyIds: ['c'],
  variants: [
    {
      prompt: 'Pick b',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
      ],
    },
    {
      prompt: 'Pick a',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
      ],
    },
  ],
};
const singleKey: QuestionKey = {
  questionId: 'q-single',
  variants: [
    {
      correct: ['b'],
      optionExplanations: { a: 'A is not it.', b: 'B is right.' },
      explanation: 'Because b.',
    },
    {
      correct: ['a'],
      optionExplanations: { a: 'A is right.', b: 'B is not it.' },
      explanation: 'Because a.',
    },
  ],
};
const multi: QuestionDefinition = {
  id: 'q-multi',
  version: 1,
  kind: 'multi',
  competencyIds: ['c'],
  variants: [
    {
      prompt: 'Pick a and c',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
        { id: 'c', text: 'C' },
      ],
    },
  ],
};
const multiKey: QuestionKey = {
  questionId: 'q-multi',
  variants: [
    {
      correct: ['a', 'c'],
      optionExplanations: { a: 'A yes.', b: 'B no.', c: 'C yes.' },
      explanation: 'A and C.',
    },
  ],
};
const fill: QuestionDefinition = {
  id: 'q-fill',
  version: 1,
  kind: 'fill-in',
  competencyIds: ['c'],
  variants: [{ prompt: 'Command?' }],
};
const fillKey: QuestionKey = {
  questionId: 'q-fill',
  variants: [{ correct: ['pwd'], explanation: 'pwd prints the folder.' }],
};
const predict: QuestionDefinition = {
  id: 'q-predict',
  version: 1,
  kind: 'predict-output',
  competencyIds: ['c'],
  variants: [{ prompt: 'Output?', code: 'console.log(2 + 3)' }],
};
const predictKey: QuestionKey = {
  questionId: 'q-predict',
  variants: [{ correct: ['5'], explanation: '2 + 3 is 5.' }],
};

describe('gradeQuestion', () => {
  it('grades single choice per variant and explains the chosen wrong option', () => {
    expect(
      gradeQuestion(single, singleKey, { questionId: 'q-single', variantIndex: 0, answer: ['b'] })
        .correct,
    ).toBe(true);
    const wrong = gradeQuestion(single, singleKey, {
      questionId: 'q-single',
      variantIndex: 1,
      answer: ['b'],
    });
    expect(wrong.correct).toBe(false);
    expect(wrong.feedback).toContain('B is not it.');
    expect(wrong.explanation).toBe('Because a.');
    expect(wrong.correctAnswer).toEqual(['A']);
  });
  it('requires the exact set for multi-select and explains missed and extra options', () => {
    expect(
      gradeQuestion(multi, multiKey, { questionId: 'q-multi', variantIndex: 0, answer: ['c', 'a'] })
        .correct,
    ).toBe(true);
    const r = gradeQuestion(multi, multiKey, {
      questionId: 'q-multi',
      variantIndex: 0,
      answer: ['a', 'b'],
    });
    expect(r.correct).toBe(false);
    expect(r.feedback).toContain('B no.');
    expect(r.feedback).toContain('C yes.');
  });
  it('normalizes fill-in answers: case, surrounding and repeated spaces', () => {
    expect(
      gradeQuestion(fill, fillKey, { questionId: 'q-fill', variantIndex: 0, answer: ['  PWD '] })
        .correct,
    ).toBe(true);
  });
  it('accepts multi-line predict-output answers with Windows line endings and stray spaces', () => {
    const twoLines: QuestionDefinition = {
      id: 'q-two',
      version: 1,
      kind: 'predict-output',
      competencyIds: ['c'],
      variants: [{ prompt: 'Output?', code: 'console.log("Login")\nconsole.log("passed")' }],
    };
    const twoKey: QuestionKey = {
      questionId: 'q-two',
      variants: [{ correct: ['Login\npassed'], explanation: 'Two lines.' }],
    };
    expect(
      gradeQuestion(twoLines, twoKey, {
        questionId: 'q-two',
        variantIndex: 0,
        answer: ['Login  \r\n passed\n'],
      }).correct,
    ).toBe(true);
    expect(
      gradeQuestion(twoLines, twoKey, {
        questionId: 'q-two',
        variantIndex: 0,
        answer: ['login\npassed'],
      }).correct,
    ).toBe(false);
  });
  it('keeps predict-output case-sensitive but trims spaces', () => {
    expect(
      gradeQuestion(predict, predictKey, {
        questionId: 'q-predict',
        variantIndex: 0,
        answer: [' 5 '],
      }).correct,
    ).toBe(true);
    expect(
      gradeQuestion(predict, predictKey, {
        questionId: 'q-predict',
        variantIndex: 0,
        answer: ['2 + 3'],
      }).correct,
    ).toBe(false);
  });
  it('treats a missing answer as incorrect with a clear message', () => {
    const r = gradeQuestion(fill, fillKey, undefined);
    expect(r.correct).toBe(false);
    expect(r.feedback).toMatch(/didn't answer/);
  });
  it('rejects an unknown variant index', () => {
    expect(() =>
      gradeQuestion(single, singleKey, { questionId: 'q-single', variantIndex: 7, answer: ['a'] }),
    ).toThrow(QuizInputError);
  });
});

describe('evaluateQuizSubmission', () => {
  const exercise: PublicQuizExercise = {
    kind: 'quiz',
    id: 'quiz-1',
    version: 1,
    title: 'Quiz',
    prompt: 'Answer',
    difficulty: 1,
    competencyIds: ['c'],
    acceptanceCriteria: [{ id: 'score', text: 'Answer at least 75% correctly' }],
    hintCount: 1,
    questionIds: ['q-single', 'q-multi', 'q-fill', 'q-predict'],
    passPercent: 75,
  };
  const questions = [single, multi, fill, predict];
  const keys = [singleKey, multiKey, fillKey, predictKey];

  it('passes at the threshold and reports one requirement per question', () => {
    const r = evaluateQuizSubmission({
      exercise,
      questions,
      keys,
      answers: [
        { questionId: 'q-single', variantIndex: 0, answer: ['b'] },
        { questionId: 'q-multi', variantIndex: 0, answer: ['a', 'c'] },
        { questionId: 'q-fill', variantIndex: 0, answer: ['pwd'] },
        { questionId: 'q-predict', variantIndex: 0, answer: ['6'] },
      ],
    });
    expect(r.status).toBe('passed');
    expect(r.score.percent).toBe(75);
    expect(r.requirements).toHaveLength(4);
    expect(r.requirements[0]).toMatchObject({ criterionId: 'q-single', status: 'met' });
    expect(r.requirements[3]).toMatchObject({
      criterionId: 'q-predict',
      status: 'not-met',
      expected: '5',
      actual: '6',
    });
  });

  it('fails below the threshold', () => {
    const r = evaluateQuizSubmission({
      exercise,
      questions,
      keys,
      answers: [{ questionId: 'q-fill', variantIndex: 0, answer: ['pwd'] }],
    });
    expect(r.status).toBe('failed');
    expect(r.score.percent).toBe(25);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run --project evaluation`
Expected: FAIL (no exports).

- [ ] **Step 3: Implement**

`packages/evaluation/src/explain.ts`:

```ts
import type { ResultError, SandboxOutcome } from '@academy/shared';

type Rule = { name: string; pattern: RegExp; explain: (m: RegExpMatchArray) => string };

const RULES: Rule[] = [
  {
    name: 'ReferenceError',
    pattern: /^(.+) is not defined$/,
    explain: (m) =>
      `JavaScript doesn't know anything called \`${m[1]}\`. If you meant text, put it in quotes, like "${m[1]}". ` +
      `Otherwise check the spelling and capital letters: \`console\` and \`Console\` are different names to JavaScript.`,
  },
  {
    name: 'SyntaxError',
    pattern: /missing \) after argument list/,
    explain: () =>
      'A bracket `(` was opened but never closed with `)`, or a quote or comma is missing between values. ' +
      'Look at the line shown and count your brackets and quotes.',
  },
  {
    name: 'SyntaxError',
    pattern: /Unexpected end of input/,
    explain: () =>
      'JavaScript reached the end of your code while something was still open: a `(`, `{`, `[` or a quote was never closed.',
  },
  {
    name: 'SyntaxError',
    pattern: /Invalid or unexpected token/,
    explain: () =>
      'JavaScript found a character it does not understand. This is usually a quote that was opened but not closed, ' +
      'or "curly" quotes (“like this”) copied from a document. Use straight quotes: " or \'.',
  },
  {
    name: 'SyntaxError',
    pattern: /Unexpected (identifier|string|number)/,
    explain: () =>
      'Two values or words are next to each other with nothing joining them. You may be missing a comma, a `+`, or a quote.',
  },
  {
    name: 'TypeError',
    pattern: /^(.+) is not a function$/,
    explain: (m) =>
      `You tried to run \`${m[1]}\` as a function, but it isn't one. Check the spelling, for example \`console.log\`.`,
  },
  {
    name: 'EvalError',
    pattern: /Code generation from strings/,
    explain: () =>
      '`eval` and `new Function` are switched off in the academy sandbox for safety. Write the code directly instead.',
  },
];

export function explainError(name: string, message: string): string {
  for (const rule of RULES) {
    if (rule.name !== name) continue;
    const match = message.match(rule.pattern);
    if (match) return rule.explain(match);
  }
  return (
    `JavaScript stopped with a ${name}: "${message}". Read the message carefully and look at the line number shown. ` +
    'The error name tells you the kind of problem; the message tells you what JavaScript was doing.'
  );
}

export function explainSandboxOutcome(outcome: SandboxOutcome, timeoutMs = 3000): ResultError[] {
  const seconds = Math.round(timeoutMs / 1000);
  switch (outcome.kind) {
    case 'ok':
      return [];
    case 'syntax-error':
    case 'runtime-error': {
      const e = outcome.error ?? { name: 'Error', message: 'Unknown error' };
      const base = {
        kind: outcome.kind,
        message: `${e.name}: ${e.message}`,
        explanation: explainError(e.name, e.message),
      };
      return [e.line === undefined ? base : { ...base, line: e.line }];
    }
    case 'timeout':
      return [
        {
          kind: 'timeout',
          message: `Your program ran for more than ${seconds} seconds and was stopped.`,
          explanation: `Programs in the academy are stopped after ${seconds} seconds. This usually means a loop that never ends, or a timer (setInterval) that is never cleared.`,
        },
      ];
    case 'memory-limit':
      return [
        {
          kind: 'memory-limit',
          message: 'Your program used too much memory and was stopped.',
          explanation:
            'This usually happens when a loop keeps creating data forever. Check that your loops have a way to finish.',
        },
      ];
    case 'output-limit':
      return [
        {
          kind: 'output-limit',
          message: 'Your program printed too much text and was stopped.',
          explanation:
            'Your program printed more than the academy can show. A console.log inside a loop that never ends is the usual cause.',
        },
      ];
    case 'internal-error':
      return [
        {
          kind: 'internal-error',
          message: outcome.internalMessage ?? 'The sandbox failed.',
          explanation:
            'This problem was not caused by your code. Try again; if it keeps happening, restart the academy (stop it with Ctrl+C and run npm start again).',
        },
      ];
  }
}
```

`packages/evaluation/src/logs.ts`:

```ts
import type { ResultLog, SandboxOutcome } from '@academy/shared';

export function toResultLogs(outcome: SandboxOutcome): ResultLog[] {
  return outcome.logs.map((log, i) => ({
    stream: log.stream,
    text: log.text,
    truncated: outcome.truncated && i === outcome.logs.length - 1,
  }));
}

/** Printed stdout as lines: multi-line logs split, line ends trimmed, trailing blank lines dropped. */
export function stdoutLines(outcome: SandboxOutcome): string[] {
  const lines = outcome.logs
    .filter((l) => l.stream === 'stdout')
    .flatMap((l) => l.text.split('\n'))
    .map((l) => l.trimEnd());
  while (lines.length > 0 && lines.at(-1) === '') lines.pop();
  return lines;
}
```

`packages/evaluation/src/stdout.ts`:

```ts
import type { StdoutCase } from '@academy/shared';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function differenceHint(expected: string, actual: string): string {
  if (expected.toLowerCase() === actual.toLowerCase()) return ' Check capital letters.';
  if (expected.replace(/\s+/g, '') === actual.replace(/\s+/g, '')) return ' Check the spaces.';
  return '';
}

export function checkStdoutCase(c: StdoutCase, lines: string[]) {
  const norm = (s: string) => (c.ignoreCase ? s.toLowerCase() : s);
  const expected = c.expectedLines.join('\n');
  const actual = lines.join('\n');
  const result = (met: boolean, message: string) => ({ met, message, expected, actual });

  if (lines.length === 0 && c.expectedLines.length > 0) {
    return result(
      false,
      "Your program didn't print anything. Use console.log(...) to print a line.",
    );
  }

  if (c.match === 'includes-lines') {
    let from = 0;
    for (const want of c.expectedLines) {
      const found = lines.findIndex((line, i) => i >= from && norm(line) === norm(want));
      if (found === -1)
        return result(
          false,
          `Expected to see the line \`${want}\` (in this order), but it was not printed.`,
        );
      from = found + 1;
    }
    return result(true, 'All expected lines were printed.');
  }

  for (let i = 0; i < c.expectedLines.length; i++) {
    const want = c.expectedLines[i]!;
    const got = lines[i];
    if (got === undefined) {
      return result(
        false,
        `Your program printed ${plural(lines.length, 'line')}, but ${c.expectedLines.length} were expected. The first missing line is: \`${want}\`.`,
      );
    }
    if (norm(got) !== norm(want)) {
      return result(
        false,
        `Line ${i + 1} is different. Expected \`${want}\` but your program printed \`${got}\`.${differenceHint(want, got)}`,
      );
    }
  }
  if (lines.length > c.expectedLines.length) {
    return result(
      false,
      `Your program printed extra lines after the expected output, starting with \`${lines[c.expectedLines.length]}\`.`,
    );
  }
  return result(true, 'The output matches exactly.');
}
```

`packages/evaluation/src/code.ts`:

```ts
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
```

`packages/evaluation/src/quiz.ts`:

```ts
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
  const percent = Math.round((100 * earned) / possible);
  return {
    status: percent >= exercise.passPercent ? 'passed' : 'failed',
    score: { percent, breakdown: [{ category: 'correctness', earned, possible }] },
    requirements,
    errors: [],
    logs: [],
    findings: [],
    recommendations: [],
    limitations: [],
  };
}
```

`packages/evaluation/src/index.ts`:

```ts
export { explainError, explainSandboxOutcome } from './explain.ts';
export { stdoutLines, toResultLogs } from './logs.ts';
export { checkStdoutCase } from './stdout.ts';
export { evaluateCodeSubmission } from './code.ts';
export {
  QuizInputError,
  evaluateQuizSubmission,
  gradeQuestion,
  type QuestionGrade,
} from './quiz.ts';
```

Note: `QuizInputError extends Error {}` with no constructor is erasable syntax; fine.

- [ ] **Step 4: Run tests**

Run: `npx vitest run --project evaluation`
Expected: all PASS.

- [ ] **Step 5: Lint, format, typecheck**

Run: `npm run lint && npx prettier --write packages/evaluation && npm run typecheck -w @academy/evaluation`
Expected: clean.

- [ ] **Step 6: Commit on your branch**: `git add -A && git commit -m "Add evaluation engine for code and quiz exercises"`.
