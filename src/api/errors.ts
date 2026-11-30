/**
 * One error type for everything the API layer can fail with, classified by what the UI should
 * do about it rather than by HTTP trivia.
 */
export type ApiErrorKind =
  /** 404: wrong code. Never retried. */
  | 'notFound'
  /** 401: wrong postal code, or missing/expired token. */
  | 'unauthorized'
  /** 409: the action is no longer allowed (status changed meanwhile). */
  | 'conflict'
  /** 422: input rejected, possibly with per-field reasons. */
  | 'validation'
  /** 5xx / 429: the server is struggling. Safe to retry reads. */
  | 'server'
  /** No response at all (offline, DNS, connection reset). */
  | 'network'
  /** We gave up waiting. */
  | 'timeout'
  /** The caller cancelled (navigation, unmount). Not an error to show. */
  | 'aborted'
  /** Anything else (unexpected 4xx, unparsable body…). */
  | 'unknown';

export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    readonly kind: ApiErrorKind,
    readonly status: number | null,
    readonly code: string | null,
    readonly fields: Record<string, string> = {},
    options?: { cause?: unknown },
  ) {
    super(`API ${kind}${status ? ` (${status})` : ''}${code ? `: ${code}` : ''}`, options);
  }
}

export function kindFromStatus(status: number): ApiErrorKind {
  if (status === 401) return 'unauthorized';
  if (status === 404) return 'notFound';
  if (status === 409) return 'conflict';
  if (status === 422) return 'validation';
  if (status === 408) return 'timeout';
  if (status === 429 || status >= 500) return 'server';
  return 'unknown';
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/**
 * Transient failures worth retrying automatically, *for idempotent requests only*. Writes are
 * never retried blindly: a POST /reschedule whose response was lost may have succeeded, and
 * repeating it would burn one of the recipient's two reschedules.
 */
export function isTransient(error: unknown): boolean {
  return (
    isApiError(error) &&
    (error.kind === 'server' || error.kind === 'network' || error.kind === 'timeout')
  );
}
