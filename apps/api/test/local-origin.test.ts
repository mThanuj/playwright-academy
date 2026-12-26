import request from './request.ts';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { errorMiddleware } from '../src/errors.ts';
import { localOriginGuard } from '../src/local-origin.ts';
import { appPorts, createTestContext } from './helpers.ts';

const { port, devUiPort } = appPorts;
const HINTS = '/api/exercises/fx-js-hello/hints/next';

let ctx: Awaited<ReturnType<typeof createTestContext>>;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => ctx.cleanup());

const hintsRevealed = async () =>
  (await ctx.db.exerciseProgress.findUnique({ where: { exerciseId: 'fx-js-hello' } }))
    ?.hintsRevealed ?? 0;

// Tests run in file order: every refused request comes first and must leave hintsRevealed at 0.
describe('local origin guard on /api', () => {
  describe('refuses', () => {
    it.each([
      [`evil.example:${port}`, 'a DNS-rebinding hostname on the academy port'],
      ['evil.example', 'a foreign hostname'],
      [`127.0.0.1:${port + 1}`, 'another local port'],
      ['localhost', 'a local hostname without the academy port'],
    ])('a foreign Host %s (%s) with 403', async (host) => {
      const r = await request(ctx.app).get('/api/health').set('host', host).expect(403);
      expect(r.body).toEqual({
        error: {
          code: 'FORBIDDEN_HOST',
          message: `The academy only answers requests addressed to http://127.0.0.1:${port} or http://localhost:${port}. Open the academy at one of those addresses.`,
        },
      });
    });

    it('a foreign Host on a JSON POST with 403, and records nothing', async () => {
      await request(ctx.app).post(HINTS).set('host', `evil.example:${port}`).send({}).expect(403);
      expect(await hintsRevealed()).toBe(0);
    });

    it.each([
      'http://127.0.0.1:4500',
      'http://evil.example',
      `http://evil.example:${port}`,
      `https://127.0.0.1:${port}`,
      'null',
    ])('a JSON POST from the foreign Origin %s with 403, and records nothing', async (origin) => {
      const r = await request(ctx.app).post(HINTS).set('origin', origin).send({}).expect(403);
      expect(r.body.error).toEqual({
        code: 'FORBIDDEN_ORIGIN',
        message: `The academy refused this change because it came from another website. Make changes from the academy itself at http://127.0.0.1:${port}.`,
      });
      expect(await hintsRevealed()).toBe(0);
    });

    it('a text/plain POST to hints/next with 415, and records nothing', async () => {
      const r = await request(ctx.app)
        .post(HINTS)
        .set('content-type', 'text/plain')
        .send('{}')
        .expect(415);
      expect(r.body).toEqual({
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message:
            'The academy only accepts changes sent as JSON. Send the request with the header "Content-Type: application/json".',
        },
      });
      expect(await hintsRevealed()).toBe(0);
    });

    it('a POST with no body and no Content-Type (a no-cors fetch) with 415', async () => {
      await request(ctx.app).post(HINTS).expect(415);
      expect(await hintsRevealed()).toBe(0);
    });

    it('a form-encoded PUT with 415, and saves no draft', async () => {
      await request(ctx.app)
        .put('/api/exercises/fx-js-hello/draft')
        .set('content-type', 'application/x-www-form-urlencoded')
        .send('code=x')
        .expect(415);
      const row = await ctx.db.exerciseProgress.findUnique({
        where: { exerciseId: 'fx-js-hello' },
      });
      expect(row?.draftCode ?? null).toBeNull();
    });
  });

  describe('allows', () => {
    it('a GET without an Origin', async () => {
      const r = await request(ctx.app).get('/api/curriculum').expect(200);
      expect(r.body.phases.length).toBeGreaterThan(0);
    });

    it.each([`127.0.0.1:${port}`, `localhost:${port}`, `LOCALHOST:${port}`])(
      'a GET with Host %s',
      async (host) => {
        await request(ctx.app).get('/api/health').set('host', host).expect(200);
      },
    );

    it('a same-origin JSON POST (with a charset parameter)', async () => {
      const r = await request(ctx.app)
        .post(HINTS)
        .set('origin', `http://127.0.0.1:${port}`)
        .set('content-type', 'application/json; charset=utf-8')
        .send({})
        .expect(200);
      expect(r.body).toMatchObject({ hint: { index: 0 }, hintsRevealed: 1 });
      expect(await hintsRevealed()).toBe(1);
    });

    it('a JSON POST through the Vite dev proxy (browser Origin on the dev port)', async () => {
      // Vite's '/api' proxy shorthand rewrites Host to the API target but forwards Origin as is.
      const r = await request(ctx.app)
        .post(HINTS)
        .set('origin', `http://localhost:${devUiPort}`)
        .send({})
        .expect(200);
      expect(r.body).toMatchObject({ hint: { index: 1 }, hintsRevealed: 2 });
    });

    it.each([`127.0.0.1:${devUiPort}`, `localhost:${devUiPort}`])(
      'a GET with the dev server Host %s',
      async (host) => {
        await request(ctx.app).get('/api/health').set('host', host).expect(200);
      },
    );

    it('requests that reach the API router as before (unknown paths still 404)', async () => {
      const r = await request(ctx.app).get('/api/nope').expect(404);
      expect(r.body.error.code).toBe('NOT_FOUND');
    });
  });

  it('accepts a bare local Host and Origin when the academy runs on port 80', async () => {
    const app = express();
    app.use('/api', localOriginGuard({ port: 80, devUiPort }), (_req, res) => {
      res.json({ ok: true });
    });
    app.use(errorMiddleware);
    await request(app).get('/api/x').set('host', '127.0.0.1').expect(200);
    await request(app)
      .post('/api/x')
      .set('host', 'localhost')
      .set('origin', 'http://localhost')
      .send({})
      .expect(200);
    await request(app).get('/api/x').set('host', `127.0.0.1:${port}`).expect(403);
  });
});
