import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer, type AddressInfo, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, afterEach, describe, expect, it } from 'vitest';

const main = resolve(import.meta.dirname, '../src/main.ts');

// Every wait below gives up well before the test timeout, so a failure reports what it was waiting
// for and afterEach always gets to stop the children and close the servers.
const TEST_TIMEOUT_MS = 60_000;
const STARTUP_MS = 20_000; // migrations, then listen (or fail to)
const EXIT_MS = 10_000;
const FETCH_MS = 5_000;
const KILL_GRACE_MS = 2_000;

interface Exit {
  code: number | null;
  signal: NodeJS.Signals | null;
}
interface Launched {
  child: ChildProcess;
  exited: Promise<Exit>;
  hasExited: () => boolean;
  output: () => string;
}

const launched = new Set<Launched>();
const servers = new Set<Server>();
const dirs: string[] = [];

afterEach(async () => {
  await Promise.all([...launched].map(stop));
  launched.clear();
  await Promise.all([...servers].map(closeServer));
});
afterAll(async () => {
  await Promise.all(dirs.map((d) => rm(d, { recursive: true, force: true })));
});

const TIMED_OUT = Symbol('timed out');
/** Races `p` against a timer that is always cleared, so no timer outlives the wait. */
async function orTimeout<T>(p: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<typeof TIMED_OUT>((done) => {
    timer = setTimeout(() => done(TIMED_OUT), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function launch(port: number): Promise<Launched> {
  const dataDir = await mkdtemp(join(tmpdir(), 'academy-launch-'));
  dirs.push(dataDir);
  const child = spawn(process.execPath, [main], {
    env: { ...process.env, ACADEMY_PORT: String(port), ACADEMY_DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  let done = false;
  // Listen for exit and spawn errors straight away, so neither can happen unobserved.
  const exited = new Promise<Exit>((settle) => {
    child.once('exit', (code, signal) => {
      done = true;
      settle({ code, signal });
    });
    child.on('error', (err) => {
      output += `\n[launcher test] child process error: ${err.message}\n`;
      if (child.pid === undefined) {
        done = true; // never started, so no 'exit' will follow
        settle({ code: null, signal: null });
      }
    });
  });
  child.stdout.on('data', (d) => (output += d));
  child.stderr.on('data', (d) => (output += d));
  const l: Launched = { child, exited, hasExited: () => done, output: () => output };
  launched.add(l);
  return l;
}

/** SIGTERM, then SIGKILL if the child is still alive after a short grace period. */
async function stop(l: Launched): Promise<void> {
  if (l.hasExited()) return;
  l.child.kill('SIGTERM');
  if ((await orTimeout(l.exited, KILL_GRACE_MS)) !== TIMED_OUT) return;
  l.child.kill('SIGKILL');
  await orTimeout(l.exited, KILL_GRACE_MS);
}

async function exitOf(l: Launched, ms: number): Promise<Exit> {
  const exit = await orTimeout(l.exited, ms);
  if (exit === TIMED_OUT)
    throw new Error(`The academy did not exit within ${ms} ms.\n${l.output()}`);
  return exit;
}

async function waitFor(what: string, check: () => boolean, l: Launched, ms = STARTUP_MS) {
  const end = Date.now() + ms;
  for (;;) {
    if (check()) return;
    if (l.hasExited()) throw new Error(`The academy exited before ${what}.\n${l.output()}`);
    if (Date.now() >= end) {
      throw new Error(`Timed out after ${ms} ms waiting for ${what}.\n${l.output()}`);
    }
    await sleep(100);
  }
}

/** Listens on an OS-chosen port on 127.0.0.1. Errors reject instead of being thrown uncaught. */
function listenOnFreePort(server: Server): Promise<number> {
  servers.add(server); // afterEach closes it, whatever happens
  return new Promise((done, fail) => {
    server.on('error', fail);
    server.listen(0, '127.0.0.1', () => done((server.address() as AddressInfo).port));
  });
}

function closeServer(server: Server): Promise<void> {
  servers.delete(server);
  return new Promise((done) => (server.listening ? server.close(() => done()) : done()));
}

/**
 * A port the OS reports free. `loadConfig` refuses ACADEMY_PORT=0, so the child needs a real
 * number: take one from the OS and release it just before the child binds it.
 */
async function freePort(): Promise<number> {
  const probe = createServer();
  const port = await listenOnFreePort(probe);
  await closeServer(probe);
  return port;
}

// Binding a local port is blocked in some sandboxed shells. Skip there with a visible reason, but
// never in CI (GitHub sets CI=true), so CI always exercises the real launcher.
const canListen = await new Promise<boolean>((done) => {
  const probe = createServer();
  probe.once('error', () => done(false));
  probe.listen(0, '127.0.0.1', () => probe.close(() => done(true)));
});
const skipLauncher = !canListen && !process.env.CI;
if (skipLauncher) console.warn('Skipping launcher tests: this shell cannot listen on 127.0.0.1.');

describe.skipIf(skipLauncher)('launcher', () => {
  it(
    'migrates, serves health on 127.0.0.1, and shuts down cleanly on SIGTERM',
    { timeout: TEST_TIMEOUT_MS },
    async () => {
      const port = await freePort();
      const url = `http://127.0.0.1:${port}`;
      const app = await launch(port);
      // Wait for this child's own ready line before calling it, so another process that grabbed
      // the port in the meantime can never answer in its place.
      await waitFor(`the ready line for ${url}`, () => app.output().includes(url), app);
      const res = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(FETCH_MS) });
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ status: 'ok' });
      app.child.kill('SIGTERM');
      expect(await exitOf(app, EXIT_MS)).toEqual({ code: 0, signal: null });
    },
  );

  it('explains a port that is already in use', { timeout: TEST_TIMEOUT_MS }, async () => {
    // The blocker holds an OS-chosen port and the child is pointed at it: no fixed port, no race.
    const port = await listenOnFreePort(createServer());
    const app = await launch(port);
    expect(await exitOf(app, STARTUP_MS)).toMatchObject({ code: 1 });
    expect(app.output()).toContain(`Port ${port} is already in use`);
    expect(app.output()).toMatch(/ACADEMY_PORT/);
  });
});
