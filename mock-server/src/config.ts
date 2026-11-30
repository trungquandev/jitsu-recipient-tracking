/**
 * Mock server configuration. Every knob can be overridden from the environment so the same
 * server can run "like production" (defaults, matching the exercise) or in a compressed demo
 * mode (`npm run dev:demo`) where tokens expire quickly and drivers move faster.
 */
export interface MockConfig {
  port: number;
  /** Random latency added to every request. */
  latencyMinMs: number;
  latencyMaxMs: number;
  /** Probability that a GET (including the stream handshake) fails with 503. */
  getFailureRate: number;
  /** Each SSE connection is closed by the server after a random duration in this range. */
  streamDropMinMs: number;
  streamDropMaxMs: number;
  streamHeartbeatMs: number;
  tokenTtlMs: number;
  /** Simulation speed multiplier: 2 means drivers move twice as fast. */
  simulationSpeed: number;
  /** How often the simulator advances (real time). */
  simulationTickMs: number;
  /** Zone the mock pretends the delivery addresses are in (used for ETA windows and dates). */
  timeZone: string;
  /** Prefix for asset URLs (logos, POD photos) as seen by the browser. */
  assetBaseUrl: string;
}

function numberFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`${name} must be a number, got "${raw}"`);
  return value;
}

export function loadConfig(argv: string[] = process.argv): MockConfig {
  // `--demo` compresses the timings that are too slow to show in a short video.
  const demo = argv.includes('--demo');
  return {
    port: numberFromEnv('MOCK_PORT', 8787),
    latencyMinMs: numberFromEnv('MOCK_LATENCY_MIN_MS', 200),
    latencyMaxMs: numberFromEnv('MOCK_LATENCY_MAX_MS', 1000),
    getFailureRate: numberFromEnv('MOCK_GET_FAILURE_RATE', 0.1),
    streamDropMinMs: numberFromEnv('MOCK_STREAM_DROP_MIN_S', demo ? 15 : 30) * 1000,
    streamDropMaxMs: numberFromEnv('MOCK_STREAM_DROP_MAX_S', demo ? 25 : 60) * 1000,
    streamHeartbeatMs: 15_000,
    tokenTtlMs: numberFromEnv('MOCK_TOKEN_TTL_S', demo ? 60 : 15 * 60) * 1000,
    simulationSpeed: numberFromEnv('MOCK_SPEED', 1),
    simulationTickMs: 1000,
    timeZone: process.env.MOCK_TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone,
    assetBaseUrl: process.env.MOCK_ASSET_BASE_URL ?? '/api',
  };
}

/** Deterministic, no-chaos config for tests. */
export function testConfig(overrides: Partial<MockConfig> = {}): MockConfig {
  return {
    port: 0,
    latencyMinMs: 0,
    latencyMaxMs: 0,
    getFailureRate: 0,
    streamDropMinMs: 60_000,
    streamDropMaxMs: 60_000,
    streamHeartbeatMs: 15_000,
    tokenTtlMs: 15 * 60 * 1000,
    simulationSpeed: 1,
    simulationTickMs: 1000,
    timeZone: 'America/Los_Angeles',
    assetBaseUrl: '/api',
    ...overrides,
  };
}
