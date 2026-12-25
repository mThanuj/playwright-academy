import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadFixtureCurriculum } from '@academy/curriculum/testing';
import { createSandbox } from '@academy/sandbox';
import type { CodeRunner, SandboxOutcome } from '@academy/shared';
import { createApp } from '../src/app.ts';
import { createPrisma, runMigrations } from '../src/db.ts';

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
