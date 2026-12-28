import { type ChildProcess, type SpawnOptions, spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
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

  it('keeps Proxy working for ordinary handlers', async () => {
    const o = await runInSandbox(`
      const log = [];
      const handler = {
        get(t, k, r) { log.push('get ' + String(k)); return k === 'missing' ? 'default' : Reflect.get(t, k, r); },
        set(t, k, v) { log.push('set ' + k); t[k] = v * 2; return true; },
        has(t, k) { return k === 'secret' ? false : k in t; },
        deleteProperty(t, k) { log.push('delete ' + k); return delete t[k]; },
        ownKeys(t) { return Reflect.ownKeys(t).filter((k) => k !== 'secret'); },
        apply(t, self, args) { return 'called with ' + args.join('+') + ' this=' + (this === handler); },
        construct(t, args) { return { made: args.length }; },
      };
      const p = new Proxy({ secret: 1, a: 1 }, handler);
      p.b = 2;
      delete p.a;
      console.log(p.missing, p.b, 'secret' in p, Object.keys(p).join(','), log.join(';'));
      const f = new Proxy(function () {}, handler);
      console.log(f(1, 2), new f(1, 2, 3).made, Array.isArray(new Proxy([], {})), typeof new Proxy(() => {}, {}));
      const { proxy, revoke } = Proxy.revocable({ x: 1 }, {});
      console.log(proxy.x);
      revoke();
      try { proxy.x; } catch (e) { console.log(e.name); }
      try { new Proxy({}, null); } catch (e) { console.log(e.name); }
      try { Proxy({}, {}); } catch (e) { console.log(e.name); }
      const handlerLater = {};
      const late = new Proxy({}, handlerLater);
      handlerLater.get = () => 'added later';
      console.log(late.anything, Proxy.name, Proxy.length);
    `);
    expect(o.kind).toBe('ok');
    expect(stdout(o)).toEqual([
      'default 4 false b set b;delete a;get missing;get b',
      'called with 1+2 this=true 3 true function',
      '1',
      'TypeError',
      'TypeError',
      'TypeError',
      'added later Proxy 2',
    ]);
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

  it('reports thrown objects that cannot be turned into text, without harness internals', async () => {
    for (const code of [
      'throw Object.create(null)',
      'setTimeout(() => { throw Object.create(null) }, 0)',
      'throw { get name() { throw new Error("n") }, get message() { throw new Error("m") }, get stack() { throw new Error("s") } }',
      'throw new Proxy({}, { get() { throw new Error("trap") }, getPrototypeOf() { throw new Error("trap") } })',
    ]) {
      const o = await runInSandbox(code);
      expect(o.kind, code).toBe('runtime-error');
      expect(o.error, code).toMatchObject({ name: 'Error', message: '[object Object]' });
      expect(JSON.stringify(o), code).not.toMatch(/harness/);
    }
  });

  it('keeps a huge error message from turning into an output-limit', async () => {
    const o = await runInSandbox('throw new Error("x".repeat(2_000_000))');
    expect(o.kind).toBe('runtime-error');
    expect(o.error?.message.length).toBeLessThanOrEqual(1_000);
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

  it('reports infinite recursion that prints as a RangeError, well before the time limit', async () => {
    // The classic missing base case. The stack overflows inside console.log at some depth, about
    // 10 000 calls in. The entry cap (5000 by default) would end this run first, so it is lifted
    // here: this test is about the overflow, and output-cap.test.ts covers the cap.
    const o = await runInSandbox(
      'function countDown(n) { console.log(n); countDown(n - 1); }\ncountDown(3);',
      { maxLogEntries: 100_000 },
    );
    expect(o.kind).toBe('runtime-error');
    expect(o.error).toMatchObject({
      name: 'RangeError',
      message: 'Maximum call stack size exceeded',
    });
    expect(stdout(o).slice(0, 3)).toEqual(['3', '2', '1']);
    expect(o.durationMs).toBeLessThan(2000);
  });

  it('keeps printing after a stack overflow that the program catches', async () => {
    // Prints about 10 000 lines before the overflow, so the entry cap is lifted (see above).
    const o = await runInSandbox(
      'function f(n) { console.log(n); f(n + 1); }\ntry { f(0); } catch (e) { console.log("caught", e.name); }',
      { maxLogEntries: 100_000 },
    );
    expect(o.kind).toBe('ok');
    expect(stdout(o).at(-1)).toBe('caught RangeError');
    expect(o.durationMs).toBeLessThan(2000);
  });

  it('keeps output working when a stack overflow lands anywhere inside console.log', async () => {
    // Unwinding calls console.log at every stack depth (about 7000 of them), so the overflow hits
    // every point of it. The entry cap is lifted so that every depth gets to print.
    const o = await runInSandbox(
      `
      const names = new Set();
      const dive = (n) => {
        try { dive(n + 1); } catch {}
        try { console.log(n); } catch (e) { names.add(e instanceof RangeError ? 'RangeError' : 'other ' + e.name); }
      };
      dive(0);
      console.log('after', [...names].join(','));
    `,
      { maxLogEntries: 100_000 },
    );
    expect(o.kind).toBe('ok');
    expect(stdout(o).at(-1)).toBe('after RangeError');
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

  it('stops a timer that fires after the time limit, on the harness wall clock', async () => {
    const o = await runInSandbox('setTimeout(() => console.log("late"), 4000)', {
      timeoutMs: 3000,
    });
    expect(o.kind).toBe('timeout');
    expect(o.logs).toEqual([]);
    // The parent's hard kill would only come at 3000 ms + startup grace.
    expect(o.durationMs).toBeLessThan(4000);
  });

  it('kills a child whose event loop is stuck, so the harness deadline cannot fire', async () => {
    const pids: number[] = [];
    const sandbox = createSandbox({ onSpawn: (pid) => pids.push(pid) });
    const o = await sandbox.run('setTimeout(() => { console.log("tick"); while (true) {} }, 10)', {
      timeoutMs: 300,
    });
    expect(o.kind).toBe('timeout');
    // What the callback printed before it hung still arrives.
    expect(stdout(o)).toEqual(['tick']);
    expect(o.durationMs).toBeGreaterThanOrEqual(2000);
    expect(pids).toHaveLength(1);
    expect(() => process.kill(pids[0]!, 0)).toThrow();
  });

  it('SIGKILLs a child that ignores its deadline and never answers', async () => {
    const signals: (NodeJS.Signals | null)[] = [];
    const sandbox = createSandbox({
      spawn: (command, _args, options) => {
        const child = spawn(command, ['-e', 'setInterval(() => {}, 1000)'], options);
        child.on('exit', (_code, signal) => signals.push(signal));
        return child;
      },
    });
    const o = await sandbox.run('console.log("ignored")', { timeoutMs: 200 });
    expect(o.kind).toBe('timeout');
    expect(signals).toEqual(['SIGKILL']);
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

  it('stops a child that floods stdout without newlines, before the parent buffers it all', async () => {
    const flood =
      "const c = 'a'.repeat(65536); const pump = () => { while (process.stdout.write(c)); process.stdout.once('drain', pump); }; pump();";
    const sandbox = createSandbox({
      spawn: (command, _args, options) => spawn(command, ['-e', flood], options),
    });
    const o = await sandbox.run('', { maxOutputBytes: 1000, timeoutMs: 3000 });
    expect(o.kind).toBe('output-limit');
    expect(o.truncated).toBe(true);
    expect(o.durationMs).toBeLessThan(3000);
  });

  it('runs many programs with limited concurrency', async () => {
    const sandbox = createSandbox({ maxConcurrent: 2 });
    const results = await Promise.all([1, 2, 3, 4, 5].map((n) => sandbox.run(`console.log(${n})`)));
    expect(results.map((r) => stdout(r)[0])).toEqual(['1', '2', '3', '4', '5']);
  });

  it('never runs more children at once than maxConcurrent', async () => {
    const track = (counter: { live: number; peak: number }, maxConcurrent: number) =>
      createSandbox({
        maxConcurrent,
        spawn: (command, args, options) => {
          const child = spawn(command, args, options);
          counter.live++;
          counter.peak = Math.max(counter.peak, counter.live);
          child.once('exit', () => counter.live--);
          return child;
        },
      });
    const limited = { live: 0, peak: 0 };
    const unlimited = { live: 0, peak: 0 };
    const program = (n: number) => `setTimeout(() => console.log(${n}), 200)`;
    const runs = [1, 2, 3, 4, 5];
    const limitedSandbox = track(limited, 2);
    const results = await Promise.all(runs.map((n) => limitedSandbox.run(program(n))));
    expect(results.map((r) => stdout(r)[0])).toEqual(['1', '2', '3', '4', '5']);
    expect(limited.peak).toBe(2);
    // Control: the same measurement does see overlap when the limit allows it.
    const unlimitedSandbox = track(unlimited, 5);
    await Promise.all(runs.map((n) => unlimitedSandbox.run(program(n))));
    expect(unlimited.peak).toBeGreaterThan(2);
  });
});

describe('runInSandbox: memory outside the JS heap', () => {
  const BINARY_GLOBALS = [
    'ArrayBuffer',
    'SharedArrayBuffer',
    'DataView',
    'Atomics',
    'WebAssembly',
    'Int8Array',
    'Uint8Array',
    'Uint8ClampedArray',
    'Int16Array',
    'Uint16Array',
    'Int32Array',
    'Uint32Array',
    'Float16Array',
    'Float32Array',
    'Float64Array',
    'BigInt64Array',
    'BigUint64Array',
  ];

  it('removes binary buffers, typed arrays, Atomics, and WebAssembly', async () => {
    const o = await runInSandbox(
      `const names = ${JSON.stringify(BINARY_GLOBALS)};
       console.log(names.filter((n) => n in globalThis || typeof globalThis[n] !== 'undefined').join(',') || 'none');`,
    );
    expect(stdout(o)).toEqual(['none']);
  });

  it('leaves no path to them through prototypes or properties of what remains', async () => {
    const o = await runInSandbox(`
      const banned = new Set([...${JSON.stringify(BINARY_GLOBALS)}, 'TypedArray']);
      const seen = new Set();
      const queue = [globalThis];
      const hits = [];
      while (queue.length > 0) {
        const o = queue.shift();
        if ((typeof o !== 'object' && typeof o !== 'function') || o === null || seen.has(o)) continue;
        seen.add(o);
        if (typeof o === 'function' && banned.has(o.name)) hits.push(o.name);
        const tag = Object.prototype.toString.call(o);
        if (/ArrayBuffer|DataView|Atomics|WebAssembly|\\wArray\\]$/.test(tag)) hits.push(tag);
        queue.push(Object.getPrototypeOf(o));
        for (const key of Reflect.ownKeys(o)) {
          const d = Object.getOwnPropertyDescriptor(o, key);
          if (d) queue.push(d.value, d.get, d.set);
        }
      }
      console.log(seen.size > 500 ? 'walked' : 'walked too little: ' + seen.size, hits.join(',') || 'none');
      try { Object.getPrototypeOf(Uint8Array); } catch (e) { console.log(e.name); }
    `);
    expect(o.kind).toBe('ok');
    expect(stdout(o)).toEqual(['walked none', 'ReferenceError']);
  });

  it('cannot allocate large off-heap buffers', async () => {
    const typed = await runInSandbox(
      'const a = []; for (let i = 0; i < 4; i++) { const b = new Uint8Array(256 * 1024 * 1024); b.fill(1); a.push(b); }',
      { memoryMb: 32 },
    );
    expect(typed.kind).toBe('runtime-error');
    expect(typed.error).toMatchObject({
      name: 'ReferenceError',
      message: 'Uint8Array is not defined',
    });
    const wasm = await runInSandbox('new WebAssembly.Memory({ initial: 4096 })', { memoryMb: 32 });
    expect(wasm.error).toMatchObject({
      name: 'ReferenceError',
      message: 'WebAssembly is not defined',
    });
  });

  it('still lets beginners use strings, arrays, objects, Map, Set, JSON, and Math', async () => {
    const o = await runInSandbox(`
      const m = new Map([['a', 1]]); const s = new Set([1, 1, 2]);
      console.log([3, 1, 2].sort().join(','), m.get('a'), s.size, JSON.stringify({ x: [1] }), Math.max(1, 2), 'ab'.toUpperCase());
    `);
    expect(stdout(o)).toEqual(['1,2,3 1 2 {"x":[1]} 2 AB']);
  });
});

describe('runInSandbox: robustness of the host side', () => {
  const failingSpawn = (code: string) => (): ChildProcess => {
    // What child_process.spawn returns on EMFILE/ENFILE: no pid, no stdio, an 'error' next tick.
    const child = new EventEmitter() as unknown as ChildProcess;
    Object.assign(child, {
      pid: undefined,
      stdin: null,
      stdout: null,
      stderr: null,
      kill: () => false,
    });
    process.nextTick(() => {
      child.emit('error', Object.assign(new Error(`spawn node ${code}`), { code }));
      child.emit('close', -24, null);
    });
    return child;
  };

  it('resolves internal-error, without crashing, when the system is out of file handles', async () => {
    for (const code of ['EMFILE', 'ENFILE']) {
      const sandbox = createSandbox({ maxConcurrent: 1, spawn: failingSpawn(code) });
      const [first, second] = await Promise.all([sandbox.run('console.log(1)'), sandbox.run('1')]);
      expect(first).toMatchObject({ kind: 'internal-error', truncated: false, logs: [] });
      expect(first?.internalMessage).toContain(code);
      // The queue slot is released, so later runs still get an answer.
      expect(second?.kind).toBe('internal-error');
    }
  });

  it('resolves internal-error when spawn throws', async () => {
    const sandbox = createSandbox({
      spawn: (_command: string, _args: string[], _options: SpawnOptions): ChildProcess => {
        throw new Error('spawn exploded');
      },
    });
    const o = await sandbox.run('console.log(1)');
    expect(o.kind).toBe('internal-error');
    expect(o.internalMessage).toContain('spawn exploded');
  });

  it('does not leak a timer slot when a timer call is rejected', async () => {
    const o = await runInSandbox(`
      try { setTimeout(() => {}, Symbol()); } catch {}
      try { setTimeout('not a function'); } catch (e) { console.log(e.name); }
    `);
    expect(o.kind).toBe('ok');
    expect(o.durationMs).toBeLessThan(2000);
  });
});
