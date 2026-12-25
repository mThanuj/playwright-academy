# Task 2: Sandbox package

**Goal:** `@academy/sandbox` runs untrusted learner JavaScript in a separate, locked-down Node process
with timeout, heap, and output limits, streaming console output, and reporting a typed outcome.

**Files:**

- Create: `packages/sandbox/src/harness.mjs` (runs inside the child; plain JS so Node reads no
  `package.json` and needs only one `--allow-fs-read` path)
- Create: `packages/sandbox/src/index.ts`, `packages/sandbox/vitest.config.ts`
- Test: `packages/sandbox/test/sandbox.test.ts`, `packages/sandbox/test/permissions.test.ts`

**Interfaces:**

- Consumes: `SandboxOutcome`, `SandboxLimits`, `SandboxLog`, `SandboxErrorInfo`, `CodeRunner` from `@academy/shared`.
- Produces:
  ```ts
  export const HARNESS_PATH: string;
  export const DEFAULT_LIMITS: SandboxLimits; // { timeoutMs: 3000, memoryMb: 64, maxOutputBytes: 100_000 }
  export function buildNodeArgs(limits: SandboxLimits): string[]; // flags + HARNESS_PATH last
  export function sandboxEnv(): Record<string, string>;
  export interface SandboxOptions {
    maxConcurrent?: number;
    limits?: Partial<SandboxLimits>;
    onSpawn?: (pid: number) => void;
  }
  export function createSandbox(options?: SandboxOptions): CodeRunner;
  export function runInSandbox(
    code: string,
    limits?: Partial<SandboxLimits>,
  ): Promise<SandboxOutcome>;
  ```

**Security model (copy into code comments and docs/SECURITY.md in Task 13):** the child process plus
Node's permission model is the boundary: no fs writes, fs reads limited to the harness file, no
network, no child processes, no workers, no native addons, and string code generation disabled
(this closes the `this.constructor.constructor('return process')()` escape). `vm` only provides a
clean global scope; it is **not** a security boundary.

---

- [ ] **Step 1: Write failing behaviour tests**

`packages/sandbox/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { name: 'sandbox', include: ['test/**/*.test.ts'], testTimeout: 20_000 },
});
```

`packages/sandbox/test/sandbox.test.ts`:

```ts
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
```

`packages/sandbox/test/permissions.test.ts` (spawns Node with the _same_ flags and a probe script
passed via `-e`, so we test the real permission boundary, not just the vm):

```ts
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS, HARNESS_PATH, buildNodeArgs, sandboxEnv } from '../src/index.ts';

const probe = `
const out = {};
const fs = await import('node:fs');
try { fs.readFileSync(${JSON.stringify(join(process.cwd(), 'package.json'))}); out.fsRead = 'ALLOWED'; } catch (e) { out.fsRead = e.code; }
try { fs.writeFileSync(${JSON.stringify(join(tmpdir(), 'academy-sandbox-probe.txt'))}, 'x'); out.fsWrite = 'ALLOWED'; } catch (e) { out.fsWrite = e.code; }
try { (await import('node:child_process')).execSync('echo hi'); out.child = 'ALLOWED'; } catch (e) { out.child = e.code; }
try { new (await import('node:worker_threads')).Worker('1', { eval: true }); out.worker = 'ALLOWED'; } catch (e) { out.worker = e.code; }
await new Promise((resolve) => {
  import('node:net').then((net) => {
    try {
      const s = net.connect(80, '127.0.0.1');
      s.on('connect', () => { out.net = 'ALLOWED'; s.destroy(); resolve(); });
      s.on('error', (e) => { out.net = e.code; resolve(); });
    } catch (e) { out.net = e.code; resolve(); }
  });
});
out.secret = process.env.ACADEMY_TEST_SECRET ?? null;
process.stdout.write(JSON.stringify(out));
`;

describe('permission boundary', () => {
  it('denies fs, child processes, workers, network, and parent env', () => {
    process.env.ACADEMY_TEST_SECRET = 'top-secret';
    const flags = buildNodeArgs(DEFAULT_LIMITS).filter((a) => a !== HARNESS_PATH);
    const r = spawnSync(process.execPath, [...flags, '--input-type=module', '-e', probe], {
      env: sandboxEnv(),
      encoding: 'utf8',
    });
    const out = JSON.parse(r.stdout);
    expect(out).toEqual({
      fsRead: 'ERR_ACCESS_DENIED',
      fsWrite: 'ERR_ACCESS_DENIED',
      child: 'ERR_ACCESS_DENIED',
      worker: 'ERR_ACCESS_DENIED',
      net: 'ERR_ACCESS_DENIED',
      secret: null,
    });
  });

  it('puts the harness path last and never grants write/net/child/worker/addons', () => {
    const args = buildNodeArgs(DEFAULT_LIMITS);
    expect(args.at(-1)).toBe(HARNESS_PATH);
    expect(args).toContain('--permission');
    expect(args).toContain('--disallow-code-generation-from-strings');
    for (const forbidden of [
      '--allow-fs-write',
      '--allow-net',
      '--allow-child-process',
      '--allow-worker',
      '--allow-addons',
    ]) {
      expect(args.some((a) => a.startsWith(forbidden))).toBe(false);
    }
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run --project sandbox`
Expected: FAIL (no exports).

- [ ] **Step 3: Implement the harness**

`packages/sandbox/src/harness.mjs`:

```js
// Runs INSIDE the locked-down child process (see index.ts for the flags).
// Protocol: reads one JSON request from stdin: { code: string, timeoutMs: number, maxOutputBytes: number }.
// Writes newline-delimited JSON to stdout:
//   {"t":"log","s":"stdout"|"stderr","x":"text"}      one per console call, streamed immediately
//   {"t":"done","kind":"ok"|"runtime-error"|"syntax-error"|"timeout"|"output-limit","error"?:{...}}
// The output cap is enforced HERE (not only in the parent): pipe writes are asynchronous on some
// platforms, so a tight synchronous console.log loop would otherwise buffer unbounded output in
// this process and die of memory exhaustion before the parent sees a byte.
// vm gives learner code a clean global scope. It is NOT the security boundary; the process and
// Node's permission model are.
import { formatWithOptions } from 'node:util';
import vm from 'node:vm';

const FILE = 'learner.js';
let finished = false;

function send(message, after) {
  process.stdout.write(JSON.stringify(message) + '\n', after);
}

function errorInfo(value) {
  const isObject = typeof value === 'object' && value !== null;
  const name = isObject && typeof value.name === 'string' ? value.name : 'Error';
  const message = isObject && typeof value.message === 'string' ? value.message : String(value);
  const stack = isObject && typeof value.stack === 'string' ? value.stack : '';
  const match = stack.match(new RegExp(`${FILE.replace('.', '\\.')}:(\\d+)(?::(\\d+))?`));
  const info = { name, message };
  if (match) {
    info.line = Number(match[1]);
    if (match[2]) info.column = Number(match[2]);
  }
  return info;
}

function finish(kind, error) {
  if (finished) return;
  finished = true;
  const message = error ? { t: 'done', kind, error } : { t: 'done', kind };
  send(message, () => process.exit(0));
}

process.on('uncaughtException', (err) => finish('runtime-error', errorInfo(err)));
process.on('unhandledRejection', (reason) => finish('runtime-error', errorInfo(reason)));

let input = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) input += chunk;
const { code, timeoutMs, maxOutputBytes } = JSON.parse(input);

const format = (args) => formatWithOptions({ colors: false, depth: 4 }, ...args);
let outputBytes = 0;
const logTo =
  (stream) =>
  (...args) => {
    if (finished) return;
    const text = format(args);
    const size = Buffer.byteLength(text);
    if (outputBytes + size > maxOutputBytes) {
      const remaining = maxOutputBytes - outputBytes;
      if (remaining > 0)
        send({ t: 'log', s: stream, x: Buffer.from(text).subarray(0, remaining).toString() });
      outputBytes = maxOutputBytes;
      finish('output-limit');
      // Stop the learner's synchronous loop: throwing is caught by runInContext below.
      throw new Error('ACADEMY_OUTPUT_LIMIT');
    }
    outputBytes += size;
    send({ t: 'log', s: stream, x: text });
  };

let activeTimers = 0;
const handles = new Map();
let nextId = 1;
function addTimer(repeat, fn, ms, args) {
  const id = nextId++;
  activeTimers++;
  const run = () => {
    if (!repeat) {
      handles.delete(id);
      activeTimers--;
    }
    if (typeof fn === 'function') fn(...args);
  };
  handles.set(id, repeat ? setInterval(run, ms) : setTimeout(run, ms));
  return id;
}
function clearTimer(id) {
  const handle = handles.get(id);
  if (handle === undefined) return;
  clearTimeout(handle);
  clearInterval(handle);
  handles.delete(id);
  activeTimers--;
}

const context = vm.createContext(
  {
    console: {
      log: logTo('stdout'),
      info: logTo('stdout'),
      debug: logTo('stdout'),
      error: logTo('stderr'),
      warn: logTo('stderr'),
    },
    setTimeout: (fn, ms, ...args) => addTimer(false, fn, ms, args),
    setInterval: (fn, ms, ...args) => addTimer(true, fn, ms, args),
    clearTimeout: clearTimer,
    clearInterval: clearTimer,
    queueMicrotask: (fn) => queueMicrotask(fn),
  },
  { codeGeneration: { strings: false, wasm: false } },
);

let script;
try {
  script = new vm.Script(code, { filename: FILE });
} catch (err) {
  finish('syntax-error', errorInfo(err));
}

if (script) {
  try {
    script.runInContext(context, { timeout: timeoutMs });
  } catch (err) {
    if (err && err.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') finish('timeout');
    else if (!finished) finish('runtime-error', errorInfo(err));
  }
  // Wait for promises and timers started by the learner. A timer that never stops is ended by the
  // parent's wall-clock timeout.
  while (!finished) {
    await new Promise((resolve) => setImmediate(resolve));
    if (activeTimers === 0) {
      await new Promise((resolve) => setImmediate(resolve));
      if (activeTimers === 0) finish('ok');
    } else {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  }
}
```

- [ ] **Step 4: Implement the parent side**

`packages/sandbox/src/index.ts`:

```ts
import { spawn } from 'node:child_process';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  CodeRunner,
  SandboxErrorInfo,
  SandboxLimits,
  SandboxLog,
  SandboxOutcome,
} from '@academy/shared';

/**
 * Security model: the child process plus Node's permission model is the boundary (no fs writes,
 * fs reads limited to the harness file, no network, child processes, workers or addons, and no
 * string code generation). `vm` inside the harness is only a clean global scope.
 */
export const HARNESS_PATH = fileURLToPath(new URL('./harness.mjs', import.meta.url));
export const DEFAULT_LIMITS: SandboxLimits = {
  timeoutMs: 3000,
  memoryMb: 64,
  maxOutputBytes: 100_000,
};
/** Extra wall-clock time for Node startup before the parent kills the child. */
const STARTUP_GRACE_MS = 2000;
const STDERR_CAP = 10_000;

export function buildNodeArgs(limits: SandboxLimits): string[] {
  return [
    '--permission',
    `--allow-fs-read=${HARNESS_PATH}`,
    `--max-old-space-size=${limits.memoryMb}`,
    '--disallow-code-generation-from-strings',
    '--no-warnings',
    HARNESS_PATH,
  ];
}

/** No parent environment variables reach learner code. Windows needs SystemRoot to start Node. */
export function sandboxEnv(): Record<string, string> {
  return process.platform === 'win32'
    ? { SystemRoot: process.env.SystemRoot ?? 'C:\\Windows' }
    : {};
}

type DoneMessage = {
  t: 'done';
  kind: 'ok' | 'runtime-error' | 'syntax-error' | 'timeout' | 'output-limit';
  error?: SandboxErrorInfo;
};
type LogMessage = { t: 'log'; s: 'stdout' | 'stderr'; x: string };

function execute(
  code: string,
  limits: SandboxLimits,
  onSpawn?: (pid: number) => void,
): Promise<SandboxOutcome> {
  return new Promise((resolve) => {
    const started = performance.now();
    const logs: SandboxLog[] = [];
    let outputBytes = 0;
    let truncated = false;
    let done: DoneMessage | undefined;
    let killedFor: 'timeout' | 'output-limit' | undefined;
    let stderr = '';
    let buffer = '';
    let spawnError: Error | undefined;

    const child = spawn(process.execPath, buildNodeArgs(limits), {
      cwd: dirname(HARNESS_PATH),
      env: sandboxEnv(),
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    if (child.pid !== undefined) onSpawn?.(child.pid);

    const kill = (reason: 'timeout' | 'output-limit') => {
      if (killedFor) return;
      killedFor = reason;
      child.kill('SIGKILL');
    };
    const timer = setTimeout(() => kill('timeout'), limits.timeoutMs + STARTUP_GRACE_MS);

    const handleLine = (line: string) => {
      if (!line) return;
      let message: LogMessage | DoneMessage;
      try {
        message = JSON.parse(line) as LogMessage | DoneMessage;
      } catch {
        return;
      }
      if (message.t === 'done') {
        done = message;
        return;
      }
      if (killedFor) return;
      const size = Buffer.byteLength(message.x);
      if (outputBytes + size > limits.maxOutputBytes) {
        const remaining = limits.maxOutputBytes - outputBytes;
        if (remaining > 0)
          logs.push({
            stream: message.s,
            text: Buffer.from(message.x).subarray(0, remaining).toString(),
          });
        outputBytes = limits.maxOutputBytes;
        truncated = true;
        kill('output-limit');
        return;
      }
      outputBytes += size;
      logs.push({ stream: message.s, text: message.x });
    };

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      buffer += chunk;
      let index: number;
      while ((index = buffer.indexOf('\n')) >= 0) {
        handleLine(buffer.slice(0, index));
        buffer = buffer.slice(index + 1);
      }
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => {
      if (stderr.length < STDERR_CAP) stderr += chunk;
    });
    child.stdin.on('error', () => {
      /* child may exit before reading stdin; the close handler reports the outcome */
    });
    child.on('error', (err) => {
      spawnError = err;
    });
    child.on('close', (exitCode, signal) => {
      clearTimeout(timer);
      handleLine(buffer);
      const durationMs = Math.round(performance.now() - started);
      const base = { logs, durationMs, truncated };
      if (spawnError) {
        resolve({
          kind: 'internal-error',
          ...base,
          internalMessage: `Could not start the sandbox: ${spawnError.message}`,
        });
      } else if (killedFor === 'output-limit') {
        resolve({ kind: 'output-limit', ...base, truncated: true });
      } else if (killedFor === 'timeout') {
        resolve({ kind: 'timeout', ...base });
      } else if (/heap out of memory|Reached heap limit/i.test(stderr)) {
        resolve({ kind: 'memory-limit', ...base });
      } else if (done?.kind === 'output-limit') {
        resolve({ kind: 'output-limit', ...base, truncated: true });
      } else if (done) {
        resolve(
          done.error
            ? { kind: done.kind, ...base, error: done.error }
            : { kind: done.kind, ...base },
        );
      } else {
        resolve({
          kind: 'internal-error',
          ...base,
          internalMessage: `The sandbox stopped unexpectedly (exit code ${exitCode}, signal ${signal}). ${stderr.slice(0, 500)}`,
        });
      }
    });
    child.stdin.end(
      JSON.stringify({ code, timeoutMs: limits.timeoutMs, maxOutputBytes: limits.maxOutputBytes }),
    );
  });
}

export interface SandboxOptions {
  maxConcurrent?: number;
  limits?: Partial<SandboxLimits>;
  /** Test hook: receives each child pid. */
  onSpawn?: (pid: number) => void;
}

export function createSandbox(options: SandboxOptions = {}): CodeRunner {
  const maxConcurrent = options.maxConcurrent ?? 2;
  let running = 0;
  const queue: (() => void)[] = [];
  const acquire = () =>
    new Promise<void>((resolve) => {
      if (running < maxConcurrent) {
        running++;
        resolve();
      } else {
        queue.push(() => {
          running++;
          resolve();
        });
      }
    });
  const release = () => {
    running--;
    queue.shift()?.();
  };
  return {
    async run(code, limits) {
      await acquire();
      try {
        return await execute(
          code,
          { ...DEFAULT_LIMITS, ...options.limits, ...limits },
          options.onSpawn,
        );
      } finally {
        release();
      }
    },
  };
}

const defaultSandbox = createSandbox();
export function runInSandbox(
  code: string,
  limits?: Partial<SandboxLimits>,
): Promise<SandboxOutcome> {
  return defaultSandbox.run(code, limits);
}
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run --project sandbox`
Expected: all PASS. If the memory test reports `timeout` instead of `memory-limit` on a slow machine,
investigate with superpowers:systematic-debugging before changing limits; do not weaken the assertion.

- [ ] **Step 6: Lint, format, typecheck**

Run: `npm run lint && npx prettier --write packages/sandbox && npm run typecheck -w @academy/sandbox`
Expected: clean.

- [ ] **Step 7: Commit on your branch**: `git add -A && git commit -m "Add sandboxed JavaScript runner"`.
