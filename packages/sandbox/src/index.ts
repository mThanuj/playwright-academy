import { type ChildProcess, type SpawnOptions, spawn as spawnProcess } from 'node:child_process';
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
 * fs reads limited to the harness file, no network, child processes, workers or addons, no
 * string code generation, and no node:sqlite, which the permission model does not cover). `vm`
 * inside the harness is defence in depth, not the boundary: it gives learner code its own realm
 * and closes most of the routes we know of by which harness objects could reach it (see
 * harness.mjs). One known route stays open: near the stack limit, host code can throw a
 * host-realm RangeError into learner code. That is Node's own callbacks, and also the harness's
 * refuseImport, which is a host function (see docs/SECURITY.md risk 3). --frozen-intrinsics is
 * load-bearing and must stay: for that route, and any route not yet found, frozen host intrinsics
 * are all that stops learner code from changing the harness's prototypes and, for example,
 * rewriting its result message. --experimental-vm-modules is there only so the harness can refuse
 * import() with a learner-realm error (except where a stack overflow lands at its entry).
 */
export const HARNESS_PATH = fileURLToPath(new URL('./harness.mjs', import.meta.url));
export const DEFAULT_LIMITS: SandboxLimits = {
  timeoutMs: 3000,
  memoryMb: 64,
  maxOutputBytes: 100_000,
  maxLogEntries: 5_000,
};
/** Extra wall-clock time for Node startup before the parent kills the child. */
const STARTUP_GRACE_MS = 2000;
const STDERR_CAP = 10_000;
/** Each console call prints its text and a newline: both count toward `maxOutputBytes`. */
const NEWLINE_BYTES = 1;
/**
 * Slack on top of the longest log line the harness sends: JSON framing, plus a done message whose
 * error name and message the harness clips to 100 and 1000 characters.
 */
const LINE_SLACK = 8 * 1024;

export function buildNodeArgs(limits: SandboxLimits): string[] {
  return [
    '--permission',
    `--allow-fs-read=${HARNESS_PATH}`,
    `--max-old-space-size=${limits.memoryMb}`,
    '--disallow-code-generation-from-strings',
    '--frozen-intrinsics',
    '--no-experimental-sqlite',
    '--experimental-vm-modules',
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
type SpawnChild = (command: string, args: string[], options: SpawnOptions) => ChildProcess;
type Settled = Omit<SandboxOutcome, 'logs' | 'durationMs' | 'truncated'> & { truncated?: true };

const reason = (err: unknown) => (err instanceof Error ? err.message : String(err));

function execute(
  code: string,
  limits: SandboxLimits,
  spawnChild: SpawnChild,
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
    let timer: NodeJS.Timeout | undefined = undefined; // settle() may run before it is set
    let settled = false;

    // Resolves exactly once and never rejects: a failed run must not take the server down.
    const settle = (outcome: Settled) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        logs,
        durationMs: Math.round(performance.now() - started),
        truncated,
        ...outcome,
      });
    };
    const startFailure = (err: unknown) =>
      settle({
        kind: 'internal-error',
        internalMessage: `Could not start the sandbox: ${reason(err)}`,
      });

    let child: ChildProcess;
    try {
      child = spawnChild(process.execPath, buildNodeArgs(limits), {
        cwd: dirname(HARNESS_PATH),
        env: sandboxEnv(),
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });
    } catch (err) {
      startFailure(err);
      return;
    }
    // Attach before anything can throw: an unhandled 'error' event crashes the host process.
    child.on('error', (err) => {
      spawnError ??= err;
      // A child that never started may never emit 'close'.
      if (child.pid === undefined) startFailure(err);
    });
    const { stdin, stdout, stderr: errStream } = child;
    if (!stdin || !stdout || !errStream) {
      // EMFILE/ENFILE: Node returns a child without pipes and emits 'error' on the next tick.
      if (child.pid !== undefined) child.kill('SIGKILL');
      setImmediate(() => startFailure(spawnError ?? new Error('no stdio pipes')));
      return;
    }
    if (child.pid !== undefined) onSpawn?.(child.pid);

    const kill = (why: 'timeout' | 'output-limit') => {
      if (killedFor) return;
      killedFor = why;
      child.kill('SIGKILL');
    };
    timer = setTimeout(() => kill('timeout'), limits.timeoutMs + STARTUP_GRACE_MS);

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
      if (logs.length >= limits.maxLogEntries) {
        truncated = true;
        kill('output-limit');
        return;
      }
      const size = Buffer.byteLength(message.x) + NEWLINE_BYTES;
      if (outputBytes + size > limits.maxOutputBytes) {
        // Keep the part of the line that fits, with its newline, inside the cap.
        const room = limits.maxOutputBytes - outputBytes - NEWLINE_BYTES;
        if (room > 0)
          logs.push({
            stream: message.s,
            text: Buffer.from(message.x).subarray(0, room).toString(),
          });
        outputBytes = limits.maxOutputBytes;
        truncated = true;
        kill('output-limit');
        return;
      }
      outputBytes += size;
      logs.push({ stream: message.s, text: message.x });
    };

    // The harness never sends a line longer than this (every byte JSON-escaped to 6 characters).
    // A child that does is misbehaving; stop it before its output fills the host's memory.
    const maxPending = 6 * limits.maxOutputBytes + LINE_SLACK;
    stdout.setEncoding('utf8');
    stdout.on('data', (chunk: string) => {
      if (killedFor) return;
      buffer += chunk;
      let index: number;
      while ((index = buffer.indexOf('\n')) >= 0) {
        handleLine(buffer.slice(0, index));
        buffer = buffer.slice(index + 1);
      }
      if (buffer.length > maxPending) {
        buffer = '';
        truncated = true;
        kill('output-limit');
      }
    });
    errStream.setEncoding('utf8');
    errStream.on('data', (chunk: string) => {
      if (stderr.length < STDERR_CAP) stderr += chunk;
    });
    for (const stream of [stdin, stdout, errStream])
      stream.on('error', () => {
        /* e.g. the child exits before reading stdin; the close handler reports the outcome */
      });
    child.on('close', (exitCode, signal) => {
      if (!killedFor) handleLine(buffer);
      if (spawnError) {
        startFailure(spawnError);
      } else if (killedFor === 'output-limit') {
        settle({ kind: 'output-limit', truncated: true });
      } else if (killedFor === 'timeout') {
        settle({ kind: 'timeout' });
      } else if (/heap out of memory|Reached heap limit/i.test(stderr)) {
        settle({ kind: 'memory-limit' });
      } else if (done?.kind === 'output-limit') {
        settle({ kind: 'output-limit', truncated: true });
      } else if (done) {
        settle(done.error ? { kind: done.kind, error: done.error } : { kind: done.kind });
      } else {
        settle({
          kind: 'internal-error',
          internalMessage: `The sandbox stopped unexpectedly (exit code ${exitCode}, signal ${signal}). ${stderr.slice(0, 500)}`,
        });
      }
    });
    stdin.end(
      JSON.stringify({
        code,
        timeoutMs: limits.timeoutMs,
        maxOutputBytes: limits.maxOutputBytes,
        maxLogEntries: limits.maxLogEntries,
      }),
    );
  });
}

export interface SandboxOptions {
  maxConcurrent?: number;
  limits?: Partial<SandboxLimits>;
  /** Test hook: receives each child pid. */
  onSpawn?: (pid: number) => void;
  /** Test seam: replaces `child_process.spawn`, for example to simulate EMFILE. */
  spawn?: SpawnChild;
}

export function createSandbox(options: SandboxOptions = {}): CodeRunner {
  const maxConcurrent = options.maxConcurrent ?? 2;
  const spawnChild = options.spawn ?? spawnProcess;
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
          spawnChild,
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
