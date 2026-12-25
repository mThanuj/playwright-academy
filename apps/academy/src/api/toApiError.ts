import { ApiError } from './client.ts';

/** Normalises anything thrown by an API call into an ApiError the UI can show. */
export function toApiError(e: unknown): ApiError {
  return e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN', String(e));
}
