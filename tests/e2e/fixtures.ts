import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test as base } from '@playwright/test';

const repoRoot = resolve(import.meta.dirname, '../..');

export interface AcademyServer {
  url: string;
  restart(): Promise<void>;
  logs(): string;
}

async function start(port: number, dataDir: string, log: string[]): Promise<ChildProcess> {
  const child = spawn(process.execPath, ['apps/api/src/main.ts'], {
    cwd: repoRoot,
    env: { ...process.env, ACADEMY_PORT: String(port), ACADEMY_DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout?.on('data', (d) => log.push(String(d)));
  child.stderr?.on('data', (d) => log.push(String(d)));
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Academy server exited early:\n${log.join('')}`);
    const ok = await fetch(`http://127.0.0.1:${port}/api/health`)
      .then((r) => r.ok)
      .catch(() => false);
    if (ok) return child;
    await new Promise((r) => setTimeout(r, 200));
  }
  child.kill('SIGKILL');
  throw new Error(`Academy server did not become healthy:\n${log.join('')}`);
}

async function stop(child: ChildProcess) {
  if (child.exitCode !== null) return;
  const exited = new Promise((r) => child.once('exit', r));
  child.kill('SIGTERM');
  await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))]);
  if (child.exitCode === null) child.kill('SIGKILL');
}

export const test = base.extend<{ academy: AcademyServer }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires a destructuring pattern here.
  academy: async ({}, use, testInfo) => {
    const port = 4410 + testInfo.workerIndex;
    const dataDir = await mkdtemp(join(tmpdir(), 'academy-e2e-'));
    const log: string[] = [];
    let child = await start(port, dataDir, log);
    await use({
      url: `http://127.0.0.1:${port}`,
      restart: async () => {
        await stop(child);
        child = await start(port, dataDir, log);
      },
      logs: () => log.join(''),
    });
    await stop(child);
    if (testInfo.status !== testInfo.expectedStatus) {
      await testInfo.attach('server-log', { body: log.join(''), contentType: 'text/plain' });
    }
    await rm(dataDir, { recursive: true, force: true });
  },
  baseURL: async ({ academy }, use) => use(academy.url),
});
export { expect } from '@playwright/test';
