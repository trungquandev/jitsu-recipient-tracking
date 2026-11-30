/**
 * Cloudflare deployment: one Worker serves the built frontend (Workers static assets, see
 * wrangler.jsonc) and forwards /api/* to the mock API.
 *
 * The mock is stateful (in-memory store, a simulator ticking every second, long-lived SSE
 * connections), while Worker isolates are stateless and can run many copies at once. So the
 * whole mock lives in a single Durable Object: one instance, one memory, every request routed
 * to it. The Hono app is the same code the Node server runs; only this entry point differs.
 *
 * The page and the API share one origin, so the frontend keeps VITE_API_BASE_URL=/api: no
 * CORS, no preflight on PATCH/POST, and the mock's relative asset URLs work unchanged.
 *
 * A Durable Object is evicted after a while without traffic; the next request recreates it and
 * the scenarios start again from the beginning, which is fine for a demo.
 */
import { createApp } from './app.ts';
import { TokenRegistry } from './auth.ts';
import { configFromVars, type EnvVars } from './config.ts';
import { createSeed } from './seed.ts';
import { DeliverySimulator } from './simulator.ts';
import { TrackingStore } from './store.ts';

// Minimal shapes of the Cloudflare bindings used here (avoids a types dependency).
interface DurableObjectStub {
  fetch(request: Request): Promise<Response>;
}
interface DurableObjectNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStub;
}
export interface Env {
  MOCK: DurableObjectNamespace;
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** Plain-text vars from wrangler.jsonc ("vars"), e.g. MOCK_TIMEZONE, MOCK_SPEED. */
  [name: string]: unknown;
}

export class MockApi {
  private readonly app: ReturnType<typeof createApp>;

  constructor(_state: unknown, env: Env) {
    // configFromVars only reads the MOCK_* string vars; the bindings are ignored.
    const config = configFromVars(env as EnvVars);
    const now = () => Date.now();
    const store = new TrackingStore(() =>
      createSeed({ now: now(), timeZone: config.timeZone, assetBaseUrl: config.assetBaseUrl }),
    );
    const tokens = new TokenRegistry(config.tokenTtlMs, now);
    const simulator = new DeliverySimulator(store, {
      speed: config.simulationSpeed,
      tickMs: config.simulationTickMs,
      assetBaseUrl: config.assetBaseUrl,
      now,
    });
    simulator.start();
    this.app = createApp({ config, store, tokens, simulator, now, log: true });
  }

  fetch(request: Request): Promise<Response> {
    return Promise.resolve(this.app.fetch(request));
  }
}

/** Strips the /api prefix, like the Vite dev proxy does locally. */
export function toMockRequest(request: Request): Request | null {
  const url = new URL(request.url);
  if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return null;
  url.pathname = url.pathname.slice('/api'.length) || '/';
  return new Request(url.toString(), request);
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const mockRequest = toMockRequest(request);
    if (!mockRequest) return env.ASSETS.fetch(request);
    // Every API request goes to the same, single instance.
    return env.MOCK.get(env.MOCK.idFromName('mock')).fetch(mockRequest);
  },
};
