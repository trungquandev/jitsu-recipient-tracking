import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { TokenRegistry } from './auth.ts';
import { loadConfig } from './config.ts';
import { createSeed } from './seed.ts';
import { DeliverySimulator } from './simulator.ts';
import { TrackingStore } from './store.ts';

const config = loadConfig();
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
const app = createApp({ config, store, tokens, simulator, now, log: true });

simulator.start();
const server = serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(`\nJitsu mock API listening on http://localhost:${port}`);
  console.log(
    `latency ${config.latencyMinMs}-${config.latencyMaxMs} ms · GET failure rate ${config.getFailureRate * 100}% · ` +
      `stream drops every ${config.streamDropMinMs / 1000}-${config.streamDropMaxMs / 1000} s · ` +
      `token TTL ${config.tokenTtlMs / 1000} s · speed x${config.simulationSpeed} · zone ${config.timeZone}\n`,
  );
  console.table(
    store.all().map((r) => ({
      code: r.tracking.tracking_code,
      status: r.tracking.status,
      postal_code: r.postalCode,
      branding: r.tracking.branding ? r.tracking.sender_name : '(Jitsu default)',
    })),
  );
});

function shutdown() {
  simulator.stop();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
