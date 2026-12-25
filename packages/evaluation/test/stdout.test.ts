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
