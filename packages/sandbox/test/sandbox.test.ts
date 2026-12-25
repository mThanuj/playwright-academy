import { describe, expect, it } from 'vitest';
import { createSandbox, runInSandbox } from '../src/index.ts';

const stdout = (o: { logs: { stream: string; text: string }[] }) =>
  o.logs.filter((l) => l.stream === 'stdout').map((l) => l.text);

describe('runInSandbox: normal programs', () => {
  it('captures console.log output in order', async () => {
    const o = await runInSandbox('console.log("Hello"); console.log(1 + 2);');
    expect(o.kind).toBe('ok');
    expect(stdout(o)).toEqual(['Hello', '3']);
    expect(o.truncated).toBe(false);
  });

  it('formats values like Node does', async () => {
    const o = await runInSandbox('console.log({ a: 1 }, [1, 2], "x", 2)');
    expect(stdout(o)).toEqual(['{ a: 1 } [ 1, 2 ] x 2']);
  });

  it('sends console.error and console.warn to stderr', async () => {
    const o = await runInSandbox(
      'console.error("bad"); console.warn("careful"); console.info("info")',
    );
    expect(o.logs).toEqual([
      { stream: 'stderr', text: 'bad' },
      { stream: 'stderr', text: 'careful' },
      { stream: 'stdout', text: 'info' },
    ]);
  });

  it('waits for timers and promises', async () => {
    const o = await runInSandbox(
      'setTimeout(() => console.log("later"), 20); Promise.resolve(2).then((v) => console.log(v));',
    );
    expect(o.kind).toBe('ok');
    expect(stdout(o)).toEqual(['2', 'later']);
  });

  it('hides Node internals from learner code', async () => {
    const o = await runInSandbox('console.log(typeof process, typeof require, typeof fetch)');
    expect(stdout(o)).toEqual(['undefined undefined undefined']);
  });
});

describe('runInSandbox: errors', () => {
  it('reports a syntax error with its line', async () => {
    const o = await runInSandbox('console.log("one");\nconsole.log("two"');
    expect(o.kind).toBe('syntax-error');
    expect(o.error?.name).toBe('SyntaxError');
    expect(o.error?.line).toBe(2);
    expect(o.logs).toEqual([]);
  });

  it('reports a runtime error with its line and keeps earlier output', async () => {
    const o = await runInSandbox('console.log("before");\nconsol.log("x");');
    expect(o.kind).toBe('runtime-error');
    expect(o.error).toMatchObject({
      name: 'ReferenceError',
      message: 'consol is not defined',
      line: 2,
    });
    expect(stdout(o)).toEqual(['before']);
  });

  it('reports thrown non-Error values', async () => {
    const o = await runInSandbox('throw "plain text"');
    expect(o.kind).toBe('runtime-error');
    expect(o.error).toMatchObject({ name: 'Error', message: 'plain text' });
  });

  it('reports unhandled promise rejections', async () => {
    const o = await runInSandbox('Promise.reject(new Error("boom"))');
    expect(o.kind).toBe('runtime-error');
    expect(o.error?.message).toBe('boom');
  });

  it('reports errors thrown inside timers', async () => {
    const o = await runInSandbox('setTimeout(() => { null.x }, 5)');
    expect(o.kind).toBe('runtime-error');
    expect(o.error?.name).toBe('TypeError');
  });

  it('blocks the Function-constructor escape', async () => {
    const o = await runInSandbox('this.constructor.constructor("return process")()');
    expect(o.kind).toBe('runtime-error');
    expect(o.error?.name).toBe('EvalError');
  });
});

describe('runInSandbox: limits', () => {
  it('stops a synchronous infinite loop', async () => {
    const o = await runInSandbox('console.log("start"); while (true) {}', { timeoutMs: 500 });
    expect(o.kind).toBe('timeout');
    expect(stdout(o)).toEqual(['start']);
    expect(o.durationMs).toBeLessThan(5_000);
  });

  it('stops a program whose timer never ends', async () => {
    const o = await runInSandbox('setInterval(() => {}, 10)', { timeoutMs: 500 });
    expect(o.kind).toBe('timeout');
  });

  it('stops a program that uses too much memory', async () => {
    const o = await runInSandbox('const a = []; while (true) a.push(new Array(1e6).fill(1));', {
      memoryMb: 32,
    });
    expect(o.kind).toBe('memory-limit');
  });

  it('stops a program that prints too much', async () => {
    const o = await runInSandbox('while (true) console.log("x".repeat(1000))', {
      maxOutputBytes: 5_000,
    });
    expect(o.kind).toBe('output-limit');
    expect(o.truncated).toBe(true);
    const bytes = o.logs.reduce((n, l) => n + Buffer.byteLength(l.text), 0);
    expect(bytes).toBeLessThanOrEqual(5_000);
  });

  it('kills the child process after a timeout', async () => {
    const pids: number[] = [];
    const sandbox = createSandbox({ onSpawn: (pid) => pids.push(pid) });
    await sandbox.run('while (true) {}', { timeoutMs: 300 });
    expect(pids).toHaveLength(1);
    expect(() => process.kill(pids[0]!, 0)).toThrow();
  });

  it('runs many programs with limited concurrency', async () => {
    const sandbox = createSandbox({ maxConcurrent: 2 });
    const results = await Promise.all([1, 2, 3, 4, 5].map((n) => sandbox.run(`console.log(${n})`)));
    expect(results.map((r) => stdout(r)[0])).toEqual(['1', '2', '3', '4', '5']);
  });
});
