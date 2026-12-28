import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from './generated/prisma/client.ts';

export type { PrismaClient };

export function createPrisma(databaseUrl: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: databaseUrl }) });
}

const apiRoot = resolve(import.meta.dirname, '..');
const prismaCli = join(
  dirname(createRequire(import.meta.url).resolve('prisma/package.json')),
  'build/index.js',
);

/** Applies committed migrations (prisma migrate deploy). Safe to run on every start. */
export function runMigrations(databaseUrl: string): void {
  const r = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: apiRoot,
    // CHECKPOINT_DISABLE stops the Prisma CLI's update check, which would contact
    // checkpoint.prisma.io: the academy sends nothing over the internet at run time.
    env: { ...process.env, DATABASE_URL: databaseUrl, CHECKPOINT_DISABLE: '1' },
    encoding: 'utf8',
  });
  if (r.status !== 0) {
    throw new Error(
      `The academy could not prepare its database.\n${r.stderr || r.stdout}\n` +
        'If this keeps happening, see "Troubleshooting → Database" in docs/LEARNER_GUIDE.md.',
    );
  }
}
