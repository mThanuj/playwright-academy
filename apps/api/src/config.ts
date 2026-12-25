import { join, resolve } from 'node:path';

export interface AcademyConfig {
  host: '127.0.0.1';
  port: number;
  dataDir: string;
  databaseUrl: string;
  staticDir: string;
  repoRoot: string;
}

const repoRoot = resolve(import.meta.dirname, '../../..');

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AcademyConfig {
  const port = Number(env.ACADEMY_PORT ?? 4400);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `ACADEMY_PORT must be a whole number between 1 and 65535 (got "${env.ACADEMY_PORT}").`,
    );
  }
  const dataDir = resolve(env.ACADEMY_DATA_DIR ?? join(repoRoot, 'data'));
  return {
    host: '127.0.0.1',
    port,
    dataDir,
    databaseUrl: `file:${join(dataDir, 'academy.db')}`,
    staticDir: join(repoRoot, 'apps/academy/dist'),
    repoRoot,
  };
}
