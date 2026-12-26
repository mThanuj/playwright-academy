import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../src/api/client.ts';

afterEach(() => vi.unstubAllGlobals());

const respond = (status: number, body: unknown) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/json' },
        }),
    ),
  );

describe('api client', () => {
  it('parses a valid response', async () => {
    respond(200, { status: 'ok', contentVersion: 'abc' });
    await expect(api.health()).resolves.toEqual({ status: 'ok', contentVersion: 'abc' });
  });

  it('sends JSON bodies to the right path and method', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            lessonId: 'l',
            status: 'in-progress',
            lastStepIndex: 1,
            timeSpentSec: 0,
            completedAt: null,
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);
    await api.updateLessonProgress('l', { lastStepIndex: 1 });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/lessons/l/progress',
      expect.objectContaining({ method: 'POST', body: '{"lastStepIndex":1}' }),
    );
  });

  it('turns the error envelope into ApiError', async () => {
    respond(404, { error: { code: 'NOT_FOUND', message: "We couldn't find that lesson." } });
    const err = await api.lesson('nope').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      message: "We couldn't find that lesson.",
    });
  });

  it('explains a network failure in beginner terms', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    const err = (await api.health().catch((e: unknown) => e)) as ApiError;
    expect(err.code).toBe('NETWORK');
    expect(err.message).toMatch(/npm start/);
  });

  it('rejects a response that does not match the contract', async () => {
    respond(200, { status: 'nope' });
    const err = (await api.health().catch((e: unknown) => e)) as ApiError;
    expect(err.code).toBe('BAD_RESPONSE');
  });

  it('sends the JSON content type on every change, which the API requires', async () => {
    const fetchMock = vi.fn(async () => new Response('null', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await api.nextHint('x').catch(() => undefined);
    await api.health().catch(() => undefined);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/exercises/x/hints/next',
      expect.objectContaining({ method: 'POST', headers: { 'content-type': 'application/json' } }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/health',
      expect.objectContaining({ method: 'GET', headers: {} }),
    );
  });
});
