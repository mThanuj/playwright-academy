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
  it('explains an extra or misplaced bracket or symbol', () => {
    for (const token of [')', '}']) {
      const text = explainError('SyntaxError', `Unexpected token '${token}'`);
      expect(text).toContain(`\`${token}\``);
      expect(text).toMatch(/extra or misplaced/);
      expect(text).not.toMatch(/^JavaScript stopped with a/);
    }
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
