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
