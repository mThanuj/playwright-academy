import { describe, expect, it } from 'vitest';
import { createSingleFlight } from '../src/lib/single-flight.ts';

const deferred = <T = void>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('createSingleFlight', () => {
  it('ignores a second call while the first is still running (a double-click)', async () => {
    const run = createSingleFlight();
    const gate = deferred<string>();
    let calls = 0;
    const action = () => {
      calls += 1;
      return gate.promise;
    };
    const first = run(action);
    const second = run(action);
    expect(calls).toBe(1);
    expect(await second).toBeUndefined();
    gate.resolve('started');
    expect(await first).toBe('started');
    expect(calls).toBe(1);
  });

  it('allows the next call once the first has finished', async () => {
    const run = createSingleFlight();
    expect(await run(async () => 1)).toBe(1);
    expect(await run(async () => 2)).toBe(2);
  });

  it('allows the next call after the first failed, and passes the failure on', async () => {
    const run = createSingleFlight();
    await expect(
      run(async () => {
        throw new Error('network');
      }),
    ).rejects.toThrow('network');
    expect(await run(async () => 'ok')).toBe('ok');
  });
});
