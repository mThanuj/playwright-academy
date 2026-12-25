import { Router } from 'express';
import type { AppDeps } from '../app.ts';
import { notFound } from '../errors.ts';

export function referenceRouter(deps: AppDeps): Router {
  const r = Router();

  r.get('/reference', async (_req, res) => {
    res.json({
      pages: deps.curriculum.referencePages.map(({ slug, title, summary }) => ({
        slug,
        title,
        summary,
      })),
    });
  });

  r.get('/reference/:slug', async (req, res) => {
    const page = deps.curriculum.referenceBySlug.get(req.params.slug);
    if (!page) throw notFound(`a reference page called "${req.params.slug}"`);
    res.json({ page });
  });

  return r;
}
