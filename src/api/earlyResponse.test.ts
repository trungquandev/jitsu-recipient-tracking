import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHttpClient } from './http';

afterEach(() => {
  delete window.__jitsuEarlyResponses;
});

describe('early responses', () => {
  it('adopts a request started before boot, once', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response('{"from":"network"}'));
    window.__jitsuEarlyResponses = {
      '/api/tracking/JT-1': {
        controller: new AbortController(),
        response: Promise.resolve(new Response('{"from":"early"}')),
      },
    };
    const http = createHttpClient({ baseUrl: '/api', timeoutMs: 1000, fetch: fetchMock });
    expect(await http.request('/tracking/JT-1')).toEqual({ from: 'early' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await http.request('/tracking/JT-1')).toEqual({ from: 'network' });
  });

  it('is never used for authenticated requests', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response('{"from":"network"}'));
    window.__jitsuEarlyResponses = {
      '/api/tracking/JT-1': {
        controller: new AbortController(),
        response: Promise.resolve(new Response('{"from":"early"}')),
      },
    };
    const http = createHttpClient({ baseUrl: '/api', timeoutMs: 1000, fetch: fetchMock });
    expect(await http.request('/tracking/JT-1', { token: 't' })).toEqual({ from: 'network' });
  });
});
