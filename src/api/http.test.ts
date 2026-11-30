import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, isTransient } from './errors';
import { createHttpClient } from './http';

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function clientWith(fetchImpl: typeof fetch, timeoutMs = 1000) {
  return createHttpClient({ baseUrl: '/api', timeoutMs, fetch: fetchImpl });
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('expected the request to fail');
}

afterEach(() => {
  vi.useRealTimers();
});

describe('createHttpClient', () => {
  it('sends JSON and the bearer token', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse(200, { ok: true }));
    await clientWith(fetchMock).request('/tracking/JT-1/preferences', {
      method: 'PATCH',
      token: 'abc',
      body: { safe_place: 'PORCH' },
    });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/tracking/JT-1/preferences');
    expect(init?.headers).toMatchObject({
      Authorization: 'Bearer abc',
      'Content-Type': 'application/json',
    });
    expect(init?.body).toBe('{"safe_place":"PORCH"}');
  });

  it.each([
    [404, { error: 'TRACKING_NOT_FOUND' }, 'notFound', false],
    [401, { error: 'INVALID_TOKEN' }, 'unauthorized', false],
    [409, { error: 'PREFERENCES_LOCKED' }, 'conflict', false],
    [
      422,
      { error: 'VALIDATION_FAILED', fields: { instructions: 'TOO_LONG' } },
      'validation',
      false,
    ],
    [503, { error: 'SERVICE_UNAVAILABLE' }, 'server', true],
    [429, {}, 'server', true],
  ])('classifies %i as %s', async (status, body, kind, transient) => {
    const error = await failure(clientWith(async () => jsonResponse(status, body)).request('/x'));
    expect(error.kind).toBe(kind);
    expect(error.status).toBe(status);
    expect(isTransient(error)).toBe(transient);
    if ('fields' in body) expect(error.fields).toEqual(body.fields);
  });

  it('keeps the API error code', async () => {
    const error = await failure(
      clientWith(async () => jsonResponse(409, { error: 'RESCHEDULE_NOT_ALLOWED' })).request('/x'),
    );
    expect(error.code).toBe('RESCHEDULE_NOT_ALLOWED');
  });

  it('survives non-JSON error bodies (e.g. a proxy HTML page)', async () => {
    const error = await failure(
      clientWith(async () => new Response('<html>Bad gateway</html>', { status: 502 })).request(
        '/x',
      ),
    );
    expect(error).toMatchObject({ kind: 'server', status: 502, code: null });
  });

  it('reports network failures', async () => {
    const error = await failure(
      clientWith(async () => {
        throw new TypeError('Failed to fetch');
      }).request('/x'),
    );
    expect(error.kind).toBe('network');
    expect(isTransient(error)).toBe(true);
  });

  it('times out hanging requests', async () => {
    vi.useFakeTimers();
    const hanging: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
      });
    const pending = failure(clientWith(hanging, 5000).request('/x'));
    await vi.advanceTimersByTimeAsync(5000);
    expect((await pending).kind).toBe('timeout');
  });

  it('times out when the headers arrive but the body stalls', async () => {
    vi.useFakeTimers();
    const stalledBody: typeof fetch = async (_url, init) =>
      new Response(
        new ReadableStream({
          start(controller) {
            init?.signal?.addEventListener('abort', () =>
              controller.error(new DOMException('', 'AbortError')),
            );
          },
        }),
        { status: 200 },
      );
    const pending = failure(clientWith(stalledBody, 5000).request('/x'));
    await vi.advanceTimersByTimeAsync(5000);
    expect((await pending).kind).toBe('timeout');
  });

  it('distinguishes cancellation by the caller', async () => {
    const controller = new AbortController();
    const hanging: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
      });
    const pending = failure(clientWith(hanging).request('/x', { signal: controller.signal }));
    controller.abort();
    expect((await pending).kind).toBe('aborted');
  });
});
