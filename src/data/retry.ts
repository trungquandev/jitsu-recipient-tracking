import { isApiError, isTransient } from '../api/errors';

export interface BackoffOptions {
  baseMs?: number;
  maxMs?: number;
  random?: () => number;
}

/**
 * Exponential backoff with "equal jitter": half the delay is fixed, half is random. The
 * jitter spreads reconnects out, so thousands of phones dropped by the same network blip do
 * not hammer the backend in lockstep; the fixed half keeps a minimum pause between attempts.
 *
 * attempt 1 → 0.5-1 s, 2 → 1-2 s, 3 → 2-4 s … capped at maxMs.
 */
export function backoffDelay(attempt: number, options: BackoffOptions = {}): number {
  const { baseMs = 1000, maxMs = 30_000, random = Math.random } = options;
  const ceiling = Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt - 1));
  return ceiling / 2 + random() * (ceiling / 2);
}

export const MAX_QUERY_RETRIES = 3;

/** Retry policy for idempotent reads: transient failures only, never 404/401/4xx. */
export function shouldRetryRead(failureCount: number, error: unknown): boolean {
  if (isApiError(error) && error.kind === 'aborted') return false;
  return isTransient(error) && failureCount < MAX_QUERY_RETRIES;
}

export function readRetryDelay(attemptIndex: number): number {
  return backoffDelay(attemptIndex + 1, { maxMs: 8000 });
}
