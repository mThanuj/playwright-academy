import type { RequestHandler } from 'express';
import { HttpError } from './errors.ts';

export interface LocalOriginOptions {
  /** The port the academy listens on. */
  port: number;
  /**
   * The Vite dev server port. Its `/api` proxy forwards the browser's `Origin` header unchanged
   * (and, with `changeOrigin: false`, the browser's `Host` too), so both must accept this port.
   */
  devUiPort: number;
}

const LOCAL_HOSTNAMES = ['127.0.0.1', 'localhost'];
const READ_ONLY_METHODS = new Set(['GET', 'HEAD']);

/**
 * Refuses API requests that did not come from the academy itself.
 *
 * - `Host` must be 127.0.0.1 or localhost on an academy port. This stops DNS rebinding, where a
 *   website points its own hostname at 127.0.0.1 to reach the API as if it were the same origin.
 * - Requests that change something (every method except GET and HEAD) must send
 *   `Content-Type: application/json` and, when the browser sends an `Origin`, an academy origin.
 *   Another website can send JSON here only after a CORS preflight, which this API never
 *   approves, so other pages (for example the practice lab on :4500) cannot change progress.
 */
export function localOriginGuard({ port, devUiPort }: LocalOriginOptions): RequestHandler {
  // Browsers leave the default port 80 out of Host and Origin.
  const hosts = new Set(
    [port, devUiPort].flatMap((p) =>
      LOCAL_HOSTNAMES.flatMap((name) => (p === 80 ? [name, `${name}:80`] : [`${name}:${p}`])),
    ),
  );
  const origins = new Set([...hosts].map((host) => `http://${host}`));

  return (req, _res, next) => {
    if (!hosts.has((req.headers.host ?? '').toLowerCase())) {
      next(
        new HttpError(
          403,
          'FORBIDDEN_HOST',
          `The academy only answers requests addressed to http://127.0.0.1:${port} or http://localhost:${port}. Open the academy at one of those addresses.`,
        ),
      );
      return;
    }
    if (READ_ONLY_METHODS.has(req.method)) {
      next();
      return;
    }
    const origin = req.headers.origin;
    if (origin !== undefined && !origins.has(origin.toLowerCase())) {
      next(
        new HttpError(
          403,
          'FORBIDDEN_ORIGIN',
          `The academy refused this change because it came from another website. Make changes from the academy itself at http://127.0.0.1:${port}.`,
        ),
      );
      return;
    }
    if (!isJsonContentType(req.headers['content-type'])) {
      next(
        new HttpError(
          415,
          'UNSUPPORTED_MEDIA_TYPE',
          'The academy only accepts changes sent as JSON. Send the request with the header "Content-Type: application/json".',
        ),
      );
      return;
    }
    next();
  };
}

/** `application/json`, with or without parameters such as `; charset=utf-8`. */
function isJsonContentType(value: string | undefined): boolean {
  return value?.split(';', 1)[0]?.trim().toLowerCase() === 'application/json';
}
