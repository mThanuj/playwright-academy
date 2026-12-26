import { resolveQuestion, toPublicExercise } from '@academy/curriculum';
import { DraftRequestSchema, type PublicQuestion } from '@academy/shared';
import { Router } from 'express';
import type { AppDeps } from '../app.ts';
import { HttpError, parseBody } from '../errors.ts';
import { requireLessonExercise } from '../lookups.ts';
import { ensureLearner, exerciseStateDto, quizVariantIndex } from '../progress.ts';

export function exercisesRouter(deps: AppDeps): Router {
  const r = Router();
  const c = deps.curriculum;

  r.get('/exercises/:exerciseId', async (req, res) => {
    const def = requireLessonExercise(c, req.params.exerciseId);
    const state = await exerciseStateDto(deps.db, c, def.id);
    const questions: PublicQuestion[] =
      def.kind === 'quiz'
        ? def.questionIds.flatMap((id) => {
            const q = c.questionById.get(id);
            return q
              ? [resolveQuestion(q, quizVariantIndex(state.attempts, q.variants.length))]
              : [];
          })
        : [];
    res.json({ exercise: toPublicExercise(def), questions, state });
  });

  r.put('/exercises/:exerciseId/draft', async (req, res) => {
    const def = requireLessonExercise(c, req.params.exerciseId);
    const body = parseBody(DraftRequestSchema, req.body);
    await ensureLearner(deps.db);
    await deps.db.exerciseProgress.upsert({
      where: { exerciseId: def.id },
      create: { exerciseId: def.id, draftCode: body.code },
      update: { draftCode: body.code },
    });
    res.json(await exerciseStateDto(deps.db, c, def.id));
  });

  r.post('/exercises/:exerciseId/hints/next', async (req, res) => {
    const def = requireLessonExercise(c, req.params.exerciseId);
    await ensureLearner(deps.db);
    const row = await deps.db.exerciseProgress.findUnique({ where: { exerciseId: def.id } });
    const revealed = row?.hintsRevealed ?? 0;
    if (revealed >= def.hints.length) {
      throw new HttpError(
        409,
        'NO_MORE_HINTS',
        'You have already seen every hint for this exercise.',
      );
    }
    await deps.db.exerciseProgress.upsert({
      where: { exerciseId: def.id },
      create: { exerciseId: def.id, hintsRevealed: 1 },
      update: { hintsRevealed: revealed + 1 },
    });
    res.json({
      hint: { index: revealed, markdown: def.hints[revealed]! },
      hintsRevealed: revealed + 1,
      hintCount: def.hints.length,
    });
  });

  return r;
}
