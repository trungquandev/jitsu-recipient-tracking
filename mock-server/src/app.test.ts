import { describe, expect, it } from 'vitest';
import type { TrackingDto } from '../../src/api/contract.ts';
import { createApp } from './app.ts';
import { TokenRegistry } from './auth.ts';
import { testConfig, type MockConfig } from './config.ts';
import { createSeed } from './seed.ts';
import { DeliverySimulator } from './simulator.ts';
import { TrackingStore, type StreamMessage } from './store.ts';

function setup(overrides: Partial<MockConfig> = {}) {
  let clock = Date.parse('2026-11-28T18:00:00Z');
  const now = () => clock;
  const config = testConfig(overrides);
  const store = new TrackingStore(() =>
    createSeed({ now: clock, timeZone: config.timeZone, assetBaseUrl: config.assetBaseUrl }),
  );
  const tokens = new TokenRegistry(config.tokenTtlMs, now);
  const simulator = new DeliverySimulator(store, {
    speed: 1,
    tickMs: 1000,
    assetBaseUrl: config.assetBaseUrl,
    now,
  });
  const app = createApp({ config, store, tokens, simulator, now, random: () => 0.5 });

  const json = (method: string, path: string, body?: unknown, token?: string) =>
    app.request(path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const verify = async (code: string, postal_code: string) => {
    const res = await json('POST', `/tracking/${code}/verify`, { postal_code });
    return ((await res.json()) as { token: string }).token;
  };
  return {
    app,
    store,
    simulator,
    json,
    verify,
    advanceClock: (ms: number) => (clock += ms),
  };
}

describe('GET /tracking/:code', () => {
  it('returns the tracking, case-insensitively', async () => {
    const { json } = setup();
    const res = await json('GET', '/tracking/jt-1002');
    expect(res.status).toBe(200);
    expect(((await res.json()) as TrackingDto).tracking_code).toBe('JT-1002');
  });

  it('returns 404 TRACKING_NOT_FOUND for unknown codes', async () => {
    const { json } = setup();
    const res = await json('GET', '/tracking/JT-9999');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'TRACKING_NOT_FOUND' });
  });

  it('fails GETs with 503 at the configured rate, but never writes', async () => {
    const { json } = setup({ getFailureRate: 1 });
    expect((await json('GET', '/tracking/JT-1002')).status).toBe(503);
    expect((await json('POST', '/tracking/JT-1002/verify', { postal_code: '94114' })).status).toBe(
      200,
    );
  });
});

describe('POST /tracking/:code/verify', () => {
  it('rejects a wrong postal code with 401', async () => {
    const { json } = setup();
    const res = await json('POST', '/tracking/JT-1002/verify', { postal_code: '00000' });
    expect(res.status).toBe(401);
  });

  it('issues a token scoped to one tracking code', async () => {
    const { json, verify } = setup();
    const token = await verify('JT-1002', ' 941 14 ');
    expect(
      (await json('PATCH', '/tracking/JT-1002/preferences', { safe_place: 'GARAGE' }, token))
        .status,
    ).toBe(200);
    expect(
      (await json('PATCH', '/tracking/JT-1001/preferences', { safe_place: 'GARAGE' }, token))
        .status,
    ).toBe(401);
  });

  it('expires tokens after the TTL', async () => {
    const { json, verify, advanceClock } = setup({ tokenTtlMs: 60_000 });
    const token = await verify('JT-1002', '94114');
    advanceClock(61_000);
    const res = await json(
      'PATCH',
      '/tracking/JT-1002/preferences',
      { safe_place: 'PORCH' },
      token,
    );
    expect(res.status).toBe(401);
  });
});

describe('PATCH /tracking/:code/preferences', () => {
  it('requires a token', async () => {
    const { json } = setup();
    const res = await json('PATCH', '/tracking/JT-1002/preferences', { safe_place: 'PORCH' });
    expect(res.status).toBe(401);
  });

  it('returns 409 PREFERENCES_LOCKED once out for delivery', async () => {
    const { json, verify } = setup();
    const token = await verify('JT-1003', '94110');
    const res = await json(
      'PATCH',
      '/tracking/JT-1003/preferences',
      { safe_place: 'PORCH' },
      token,
    );
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'PREFERENCES_LOCKED' });
  });

  it('returns 422 with per-field reasons', async () => {
    const { json, verify } = setup();
    const token = await verify('JT-1002', '94114');
    const res = await json(
      'PATCH',
      '/tracking/JT-1002/preferences',
      { instructions: 'x'.repeat(251), safe_place: 'ROOF' },
      token,
    );
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({
      error: 'VALIDATION_FAILED',
      fields: { instructions: 'TOO_LONG', safe_place: 'INVALID_OPTION' },
    });
  });

  it('counts emoji as one character', async () => {
    const { json, verify } = setup();
    const token = await verify('JT-1002', '94114');
    const res = await json(
      'PATCH',
      '/tracking/JT-1002/preferences',
      { instructions: '📦'.repeat(250) },
      token,
    );
    expect(res.status).toBe(200);
  });
});

describe('POST /tracking/:code/reschedule', () => {
  it('moves the window, counts the reschedule and adds a RESCHEDULED event', async () => {
    const { json, verify, store } = setup();
    const before = store.get('JT-1006')!.tracking;
    const date = before.available_dates[0]!;
    const token = await verify('JT-1006', '94118');

    const res = await json('POST', '/tracking/JT-1006/reschedule', { date }, token);
    const after = (await res.json()) as TrackingDto;

    expect(res.status).toBe(200);
    expect(after.reschedule_count).toBe(2);
    expect(after.status).toBe('AT_WAREHOUSE');
    expect(after.events[0]!.type).toBe('RESCHEDULED');
    expect(after.available_dates).not.toContain(date);
    // Same local time of day, now on the chosen date (as seen in the mock's zone)
    expect(
      new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(
        new Date(after.eta_start),
      ),
    ).toBe(date);
  });

  it('rejects dates outside available_dates with 422', async () => {
    const { json, verify } = setup();
    const token = await verify('JT-1002', '94114');
    const res = await json('POST', '/tracking/JT-1002/reschedule', { date: '2020-01-01' }, token);
    expect(res.status).toBe(422);
  });

  it('returns 409 once the limit of two is reached', async () => {
    const { json, verify } = setup();
    const token = await verify('JT-1007', '94123');
    const res = await json('POST', '/tracking/JT-1007/reschedule', { date: '2099-01-01' }, token);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'RESCHEDULE_NOT_ALLOWED' });
  });
});

describe('DeliverySimulator', () => {
  it('reveals the driver, moves them, then delivers with a POD on the stream', () => {
    const { store, simulator } = setup();
    const messages: StreamMessage[] = [];
    store.subscribe('JT-1003', (m) => messages.push(m));

    simulator.step(10_000);
    expect(store.get('JT-1003')!.tracking.driver?.lat).toBeNull();

    simulator.step(15_000); // past revealAt (20 s)
    expect(messages.at(-1)?.event).toBe('location');
    expect(store.get('JT-1003')!.tracking.driver?.lat).toEqual(expect.any(Number));

    simulator.step(5 * 60_000); // past arriveAt
    const last = messages.at(-1)!;
    expect(last.event).toBe('status');
    expect(last.data).toMatchObject({
      status: 'DELIVERED',
      event: { type: 'DELIVERED' },
      proof_of_delivery: { received_by: 'Hana (recipient)' },
    });
    expect(store.get('JT-1003')!.tracking.driver?.lat).toBeNull();
  });

  it('dispatches warehouse packages that have a plan', () => {
    const { store, simulator } = setup();
    simulator.step(50_000);
    expect(store.get('JT-1009')!.tracking.status).toBe('OUT_FOR_DELIVERY');
  });
});
