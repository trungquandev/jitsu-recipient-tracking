import type { ApiErrorBodyDto } from './contract';
import { takeEarlyResponse } from './earlyResponse';
import { ApiError, kindFromStatus } from './errors';

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
}

export interface HttpClient {
  request<T>(path: string, options?: RequestOptions): Promise<T>;
  url(path: string): string;
}

export interface HttpClientConfig {
  baseUrl: string;
  timeoutMs: number;
  fetch?: typeof fetch;
}

/**
 * Thin fetch wrapper: JSON in/out, bearer auth, a hard timeout, and every failure turned into a
 * classified ApiError. No retries here; retry policy belongs to the callers that know whether
 * a request is idempotent.
 */
export function createHttpClient(config: HttpClientConfig): HttpClient {
  const doFetch = config.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const url = (path: string) => `${config.baseUrl}${path}`;

  async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { method = 'GET', body, token, signal } = options;
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, config.timeoutMs);
    // AbortSignal.any is not available on older mobile Safari; link the signals by hand.
    const forwardAbort = () => controller.abort();
    if (signal?.aborted) controller.abort();
    signal?.addEventListener('abort', forwardAbort, { once: true });

    // A plain public GET may already be in flight since before the app booted.
    const early = method === 'GET' && !token ? takeEarlyResponse(url(path)) : undefined;
    if (early)
      controller.signal.addEventListener('abort', () => early.controller.abort(), { once: true });

    // The timeout covers the whole exchange, body included: on a weak network the headers can
    // arrive and the body stall.
    try {
      let response: Response;
      try {
        response = early
          ? await early.response
          : await doFetch(url(path), {
              method,
              signal: controller.signal,
              headers: {
                Accept: 'application/json',
                ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
              body: body !== undefined ? JSON.stringify(body) : undefined,
            });
      } catch (cause) {
        throw abortError(cause) ?? new ApiError('network', null, null, {}, { cause });
      }

      const payload = await readJson<unknown>(response);
      const aborted = abortError(null);
      if (aborted) throw aborted;

      if (!response.ok) {
        const errorBody = payload as ApiErrorBodyDto | null;
        throw new ApiError(
          kindFromStatus(response.status),
          response.status,
          typeof errorBody?.error === 'string' ? errorBody.error : null,
          errorBody?.fields ?? {},
        );
      }
      if (payload === null) throw new ApiError('unknown', response.status, 'INVALID_JSON');
      return payload as T;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', forwardAbort);
    }

    function abortError(cause: unknown): ApiError | null {
      if (timedOut) return new ApiError('timeout', null, null, {}, { cause });
      if (signal?.aborted) return new ApiError('aborted', null, null, {}, { cause });
      return null;
    }
  }

  return { request, url };
}

async function readJson<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}
