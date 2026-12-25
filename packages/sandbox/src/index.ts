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
