import { Hono } from 'hono';
import type { Context, MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { streamSSE } from 'hono/streaming';
import type { ApiErrorBodyDto, VerifyResponseDto } from '../../src/api/contract.ts';
import { logoSvg, proofOfDeliverySvg } from './assets.ts';
import type { TokenRegistry } from './auth.ts';
import type { MockConfig } from './config.ts';
import {
  canEditPreferences,
  canReschedule,
  normalizePostalCode,
  validatePreferencesPatch,
  validateRescheduleBody,
} from './rules.ts';
import { ev } from './seed.ts';
import type { DeliverySimulator } from './simulator.ts';
import { snapshot, type TrackingStore } from './store.ts';
import { hourIn, toIso, zonedTimeToUtc } from './time.ts';

export interface AppDeps {
  config: MockConfig;
  store: TrackingStore;
  tokens: TokenRegistry;
  simulator?: DeliverySimulator;
  now: () => number;
  random?: () => number;
  log?: boolean;
}

type ErrorStatus = 401 | 404 | 409 | 413 | 422 | 503;

function fail(c: Context, status: ErrorStatus, body: ApiErrorBodyDto) {
  return c.json(body, status);
}

export function createApp(deps: AppDeps) {
  const { config, store, tokens, now } = deps;
  const random = deps.random ?? Math.random;
  const between = (min: number, max: number) => min + random() * (max - min);
  const openStreams = new Set<() => void>();

  /** Realistic network: latency on everything, ~10% of GETs fail with 503. */
  const unreliableNetwork = (options: { canFail: boolean }): MiddlewareHandler =>
    async function unreliable(c, next) {
      const delay = between(config.latencyMinMs, config.latencyMaxMs);
      if (delay > 0) await new Promise((r) => setTimeout(r, delay));
      if (options.canFail && c.req.method === 'GET' && random() < config.getFailureRate) {
        c.header('Retry-After', '1');
        return fail(c, 503, { error: 'SERVICE_UNAVAILABLE', message: 'Simulated outage' });
      }
      await next();
    };

  const app = new Hono();
  if (deps.log) app.use(logger());
  // Only needed when the app is configured to call the mock cross-origin (no dev proxy).
  app.use('*', cors({ origin: '*', allowHeaders: ['Content-Type', 'Authorization'] }));
  app.use('/tracking/*', bodyLimit({ maxSize: 16 * 1024 }));
  app.use('/tracking/*', unreliableNetwork({ canFail: true }));
  app.use('/assets/*', unreliableNetwork({ canFail: false }));

  app.get('/', (c) => c.json({ name: 'jitsu-tracking-mock', ok: true }));

  // ---------------------------------------------------------------- tracking (public)

  app.get('/tracking/:code', (c) => {
    const record = store.get(c.req.param('code'));
    if (!record) return fail(c, 404, { error: 'TRACKING_NOT_FOUND' });
    // Faithful to the contract: the public response includes proof_of_delivery. Hiding it is
    // the client's job here (and a backend change is recommended in the README).
    return c.json(snapshot(record));
  });

  app.get('/tracking/:code/stream', (c) => {
    const code = c.req.param('code');
    if (!store.get(code)) return fail(c, 404, { error: 'TRACKING_NOT_FOUND' });
    c.header('X-Accel-Buffering', 'no');

    return streamSSE(c, async (stream) => {
      // Flush headers right away so the client's `open` fires before the first real event.
      await stream.write(': connected\n\n');
      await new Promise<void>((resolve) => {
        const unsubscribe = store.subscribe(code, (message) => {
          void stream.writeSSE({ event: message.event, data: JSON.stringify(message.data) });
        });
        const heartbeat = setInterval(
          () => void stream.write(': ping\n\n'),
          config.streamHeartbeatMs,
        );
        // The server hangs up on its own every 30-60 s, like a flaky proxy or mobile network.
        const dropTimer = setTimeout(
          finish,
          between(config.streamDropMinMs, config.streamDropMaxMs),
        );
        function finish() {
          clearInterval(heartbeat);
          clearTimeout(dropTimer);
          unsubscribe();
          openStreams.delete(finish);
          resolve();
        }
        openStreams.add(finish);
        stream.onAbort(finish);
      });
    });
  });

  // ---------------------------------------------------------------- verification

  app.post('/tracking/:code/verify', async (c) => {
    const code = c.req.param('code');
    const record = store.get(code);
    if (!record) return fail(c, 404, { error: 'TRACKING_NOT_FOUND' });
    const body = await c.req.json().catch(() => null);
    if (normalizePostalCode(body?.postal_code) !== record.postalCode) {
      return fail(c, 401, { error: 'INVALID_POSTAL_CODE' });
    }
    const { token, expiresAt } = tokens.issue(code);
    return c.json<VerifyResponseDto>({ token, expires_at: toIso(expiresAt) });
  });

  // ---------------------------------------------------------------- protected changes

  app.patch('/tracking/:code/preferences', async (c) => {
    const code = c.req.param('code');
    const record = store.get(code);
    if (!record) return fail(c, 404, { error: 'TRACKING_NOT_FOUND' });
    if (!tokens.isValid(c.req.header('Authorization'), code)) {
      return fail(c, 401, { error: 'INVALID_TOKEN' });
    }
    if (!canEditPreferences(record.tracking)) {
      return fail(c, 409, { error: 'PREFERENCES_LOCKED' });
    }
    const result = validatePreferencesPatch(await c.req.json().catch(() => null));
    if (!result.ok) return fail(c, 422, { error: 'VALIDATION_FAILED', fields: result.fields });

    record.tracking.preferences = { ...record.tracking.preferences, ...result.patch };
    return c.json(snapshot(record));
  });

  app.post('/tracking/:code/reschedule', async (c) => {
    const code = c.req.param('code');
    const record = store.get(code);
    if (!record) return fail(c, 404, { error: 'TRACKING_NOT_FOUND' });
    if (!tokens.isValid(c.req.header('Authorization'), code)) {
      return fail(c, 401, { error: 'INVALID_TOKEN' });
    }
    const t = record.tracking;
    if (!canReschedule(t)) return fail(c, 409, { error: 'RESCHEDULE_NOT_ALLOWED' });
    const result = validateRescheduleBody(await c.req.json().catch(() => null), t);
    if (!result.ok) return fail(c, 422, { error: 'VALIDATION_FAILED', fields: result.fields });

    // Keep the same local time-of-day window, moved to the chosen date.
    const start = hourIn(Date.parse(t.eta_start), config.timeZone);
    const duration = Date.parse(t.eta_end) - Date.parse(t.eta_start);
    const newStart = zonedTimeToUtc(result.date, start.hour, start.minute, config.timeZone);
    t.eta_start = toIso(newStart);
    t.eta_end = toIso(newStart.getTime() + duration);
    t.reschedule_count += 1;
    t.available_dates = t.available_dates.filter((d) => d !== result.date);
    // Assumption (README): a failed attempt goes back to the warehouse for the new date.
    if (t.status === 'FAILED_ATTEMPT') {
      t.status = 'AT_WAREHOUSE';
      t.driver = null;
    }
    store.appendEvent(
      record,
      ev('RESCHEDULED', toIso(now()), `Delivery rescheduled to ${result.date}`, null),
    );
    return c.json(snapshot(record));
  });

  // ---------------------------------------------------------------- static assets

  app.get('/assets/logos/:file', (c) => {
    const svg = logoSvg(c.req.param('file').replace(/\.svg$/, ''));
    if (!svg) return c.notFound();
    c.header('Cache-Control', 'public, max-age=86400');
    return c.body(svg, 200, { 'Content-Type': 'image/svg+xml' });
  });

  app.get('/assets/pod/:file', (c) => {
    const code = c.req.param('file').replace(/\.svg$/, '');
    if (!store.get(code)) return c.notFound();
    c.header('Cache-Control', 'private, max-age=300');
    return c.body(proofOfDeliverySvg(code), 200, { 'Content-Type': 'image/svg+xml' });
  });

  // ---------------------------------------------------------------- demo controls (mock only)

  app.get('/__mock/trackings', (c) =>
    c.json(
      store.all().map((r) => ({
        tracking_code: r.tracking.tracking_code,
        status: r.tracking.status,
        postal_code: r.postalCode,
        branded: r.tracking.branding !== null,
      })),
    ),
  );

  app.post('/__mock/drop-streams', (c) => {
    const count = openStreams.size;
    for (const finish of [...openStreams]) finish();
    return c.json({ dropped: count });
  });

  app.post('/__mock/reset', (c) => {
    for (const finish of [...openStreams]) finish();
    store.reset();
    deps.simulator?.reset();
    tokens.revokeAll();
    return c.json({ ok: true });
  });

  return app;
}
