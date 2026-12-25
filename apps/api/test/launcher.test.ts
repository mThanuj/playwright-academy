import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const main = resolve(import.meta.dirname, '../src/main.ts');
const dirs: string[] = [];
afterAll(async () => Promise.all(dirs.map((d) => rm(d, { recursive: true, force: true }))));

function start(port: number, dataDir: string) {
  const child = spawn(process.execPath, [main], {
    env: { ...process.env, ACADEMY_PORT: String(port), ACADEMY_DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (d) => (output += d));
  child.stderr.on('data', (d) => (output += d));
  return { child, output: () => output };
}

async function waitFor(fn: () => Promise<boolean>, ms = 30_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('timed out');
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
  it('migrates, serves health on 127.0.0.1, and shuts down cleanly on SIGTERM', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'academy-launch-'));
    dirs.push(dataDir);
    const s = start(4491, dataDir);
    await waitFor(async () => (await fetch('http://127.0.0.1:4491/api/health')).ok);
    expect(s.output()).toContain('http://127.0.0.1:4491');
    const exit = new Promise<number | null>((r) => s.child.on('exit', (code) => r(code)));
    s.child.kill('SIGTERM');
    expect(await exit).toBe(0);
  });

  it('explains a port that is already in use', async () => {
    const blocker = createServer().listen(4492, '127.0.0.1');
    await new Promise((r) => blocker.once('listening', r));
    const dataDir = await mkdtemp(join(tmpdir(), 'academy-launch-'));
    dirs.push(dataDir);
    const s = start(4492, dataDir);
    const code = await new Promise<number | null>((r) => s.child.on('exit', (c) => r(c)));
    blocker.close();
    expect(code).toBe(1);
    expect(s.output()).toMatch(/Port 4492 is already in use/);
    expect(s.output()).toMatch(/ACADEMY_PORT/);
  });
});
