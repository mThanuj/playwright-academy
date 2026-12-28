import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Curriculum } from '@academy/curriculum';
import type { CodeRunner } from '@academy/shared';
import express from 'express';
import type { PrismaClient } from './db.ts';
import { errorMiddleware, notFound } from './errors.ts';
import { localOriginGuard, type LocalOriginOptions } from './local-origin.ts';
import { apiRouter } from './routes/index.ts';

export interface AppDeps extends LocalOriginOptions {
  db: PrismaClient;
  curriculum: Curriculum;
  runner: CodeRunner;
  staticDir?: string;
  now?: () => Date;
  random?: () => number;
}

export function createApp(deps: AppDeps): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', localOriginGuard(deps), express.json({ limit: '200kb' }), apiRouter(deps));
  app.use('/api', (_req, _res, next) => next(notFound('that page of the academy API')));
  if (deps.staticDir && existsSync(join(deps.staticDir, 'index.html'))) {
    const staticDir = deps.staticDir;
    app.use(express.static(staticDir, { index: false, maxAge: '1h' }));
    // `root` makes send check dotfiles only on the part below it, so a repository under a
    // dot-directory (for example ~/.projects or .claude/worktrees) is still served.
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile('index.html', { root: staticDir }));
  }
  app.use(errorMiddleware);
  return app;
}
