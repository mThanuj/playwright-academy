import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadFixtureCurriculum } from '@academy/curriculum/testing';
import { createSandbox } from '@academy/sandbox';
import type { CodeRunner, SandboxOutcome } from '@academy/shared';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createPrisma, runMigrations } from '../src/db.ts';

const defaults = loadConfig({});
/**
 * The ports every test app accepts in `Host` and `Origin`: the default academy port and the Vite
 * dev server port. `request.ts` sends `Host: 127.0.0.1:<port>` unless a test sets another one.
 */
export const appPorts = { port: defaults.port, devUiPort: defaults.devUiPort };

export async function createTestContext(
  opts: { runner?: CodeRunner; random?: () => number; now?: () => Date } = {},
) {
  const dir = await mkdtemp(join(tmpdir(), 'academy-api-'));
  const databaseUrl = `file:${join(dir, 'test.db')}`;
  runMigrations(databaseUrl);
  const db = createPrisma(databaseUrl);
  const curriculum = loadFixtureCurriculum();
  const app = createApp({
    db,
    curriculum,
    runner: opts.runner ?? createSandbox(),
    ...appPorts,
    random: opts.random ?? (() => 0.5),
    now: opts.now ?? (() => new Date()),
  });
  return {
    app,
    db,
    curriculum,
    cleanup: async () => {
      await db.$disconnect();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

export function fakeRunner(fn: (code: string) => Partial<SandboxOutcome>): CodeRunner {
  return {
    run: async (code) => ({ kind: 'ok', logs: [], durationMs: 1, truncated: false, ...fn(code) }),
  };
}
