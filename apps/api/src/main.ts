import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { CurriculumError, loadDefaultCurriculum } from '@academy/curriculum';
import { createSandbox } from '@academy/sandbox';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { createPrisma, runMigrations } from './db.ts';
import { ensureLearner } from './progress.ts';

const fail = (message: string): never => {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
};

let config;
try {
  config = loadConfig();
} catch (e) {
  fail((e as Error).message);
}
const cfg = config!;

let curriculum;
try {
  curriculum = loadDefaultCurriculum();
} catch (e) {
  if (e instanceof CurriculumError) fail(e.message);
  throw e;
}

mkdirSync(cfg.dataDir, { recursive: true });
try {
  runMigrations(cfg.databaseUrl);
} catch (e) {
  fail((e as Error).message);
}

const db = createPrisma(cfg.databaseUrl);
await ensureLearner(db);
const dev = process.env.ACADEMY_DEV === '1';
if (!dev && !existsSync(join(cfg.staticDir, 'index.html'))) {
  console.warn(
    '! The academy website has not been built yet. Run "npm start" (it builds first) or "npm run build".',
  );
}
const app = createApp({
  db,
  curriculum: curriculum!,
  runner: createSandbox(),
  port: cfg.port,
  devUiPort: cfg.devUiPort,
  staticDir: dev ? undefined : cfg.staticDir,
});
const server = app.listen(cfg.port, cfg.host);

server.on('listening', () => {
  console.log(
    `\nPlaywright Academy is running.\n\n  Open: http://${cfg.host}:${cfg.port}\n  Progress is saved in: ${cfg.dataDir}\n\nPress Ctrl+C to stop.\n`,
  );
});
server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    fail(
      `Port ${cfg.port} is already in use. Another copy of the academy (or another program) may be running.\n` +
        `  Close it, or choose another port, e.g.  ACADEMY_PORT=4401 npm start  (Windows PowerShell: $env:ACADEMY_PORT=4401; npm start)`,
    );
  }
  fail(`The academy server could not start: ${err.message}`);
});

let stopping = false;
const shutdown = () => {
  if (stopping) return;
  stopping = true;
  server.close(() => {
    void db.$disconnect().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 3000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
