import { Router } from 'express';
import type { AppDeps } from '../app.ts';
import { curriculumRouter } from './curriculum.ts';
import { exercisesRouter } from './exercises.ts';
import { gradingRouter } from './grading.ts';
import { lessonsRouter } from './lessons.ts';
import { progressionRouter } from './progression.ts';
import { referenceRouter } from './reference.ts';

export function apiRouter(deps: AppDeps): Router {
  const r = Router();
  r.get('/health', (_req, res) => {
    res.json({ status: 'ok', contentVersion: deps.curriculum.version });
  });
  r.use(curriculumRouter(deps));
  r.use(lessonsRouter(deps));
  r.use(exercisesRouter(deps));
  r.use(referenceRouter(deps));
  r.use(gradingRouter(deps));
  r.use(progressionRouter(deps));
  return r;
}
