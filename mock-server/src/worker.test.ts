import { describe, expect, it, vi } from 'vitest';
import worker, { toMockRequest, type Env } from './worker.ts';

describe('Cloudflare worker routing', () => {
  it('strips /api and leaves everything else to the static assets', () => {
    expect(toMockRequest(new Request('https://x.dev/api/tracking/JT-1004'))?.url).toBe(
      'https://x.dev/tracking/JT-1004',
    );
    expect(toMockRequest(new Request('https://x.dev/api'))?.url).toBe('https://x.dev/');
    expect(toMockRequest(new Request('https://x.dev/track/JT-1004'))).toBeNull();
    expect(toMockRequest(new Request('https://x.dev/apiary'))).toBeNull();
  });

  it('routes all API traffic to one Durable Object instance', async () => {
    const stubFetch = vi.fn(async () => new Response('api'));
    const env = {
      MOCK: { idFromName: vi.fn(() => 'id-mock'), get: vi.fn(() => ({ fetch: stubFetch })) },
      ASSETS: { fetch: vi.fn(async () => new Response('asset')) },
    } as unknown as Env;

    expect(
      await (await worker.fetch(new Request('https://x.dev/api/tracking/JT-1'), env)).text(),
    ).toBe('api');
    expect(await (await worker.fetch(new Request('https://x.dev/track/JT-1'), env)).text()).toBe(
      'asset',
    );
    expect(env.MOCK.idFromName).toHaveBeenCalledWith('mock');
  });
});
