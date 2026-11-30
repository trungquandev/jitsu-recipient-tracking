import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/errors';
import type { StreamConnection, StreamHandlers } from '../api/stream';
import type { LatLng, StatusUpdate, Tracking, TrackingEvent } from '../domain/tracking';
import { makeEvent, makeTracking } from '../test/fixtures';
import { applyStatusUpdate, mergeSnapshot } from './reconcile';
import { TrackingStreamSync, type ConnectionState } from './streamSync';

// ----------------------------------------------------------------------------- test doubles

class FakeConnection implements StreamConnection {
  closed = false;
  constructor(readonly handlers: StreamHandlers) {}
  close() {
    this.closed = true;
  }
  // The fake keeps delivering even after close(), to prove the sync ignores stale callbacks.
  open = () => this.handlers.onOpen();
  status = (update: StatusUpdate) => this.handlers.onStatus(update);
  location = (lat: number, at: string) => this.handlers.onLocation({ lat, lng: 0, at });
  drop = () => this.handlers.onDisconnect();
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const event = (id: string, minute: number, type: TrackingEvent['type'] = 'OUT_FOR_DELIVERY') =>
  makeEvent({ id, type, timestamp: `2026-11-28T16:${String(minute).padStart(2, '0')}:00Z` });

const update = (
  e: TrackingEvent,
  status: Tracking['status'] = 'OUT_FOR_DELIVERY',
): StatusUpdate => ({
  status,
  event: e,
  hasProofOfDelivery: status === 'DELIVERED',
});

/**
 * Wires a sync to an in-memory "cache" using the real reconcile functions, like the hook does.
 */
function harness() {
  const connections: FakeConnection[] = [];
  const snapshotRequests: ReturnType<typeof deferred<Tracking>>[] = [];
  const states: ConnectionState[] = [];
  const positions: LatLng[] = [];
  let cache: Tracking | undefined;

  const sync = new TrackingStreamSync({
    open: (handlers) => {
      const connection = new FakeConnection(handlers);
      connections.push(connection);
      return connection;
    },
    fetchSnapshot: () => {
      const request = deferred<Tracking>();
      snapshotRequests.push(request);
      return request.promise.then((snapshot) => {
        cache = mergeSnapshot(cache, snapshot);
        return snapshot;
      });
    },
    applyStatusUpdate: (u) => {
      if (cache) cache = applyStatusUpdate(cache, u);
    },
    applyDriverPosition: (p) => positions.push(p),
    isFinished: () => cache?.status === 'DELIVERED',
    onStateChange: (s) => states.push(s),
    random: () => 0, // backoff = exactly half the ceiling: 500 ms, 1 s, 2 s…
  });

  return {
    sync,
    connections,
    snapshotRequests,
    states,
    positions,
    get cache() {
      return cache;
    },
    get current() {
      return connections.at(-1)!;
    },
    get pendingSnapshot() {
      return snapshotRequests.at(-1)!;
    },
    ids: () => cache?.events.map((e) => e.id),
  };
}

const tracking = (events: TrackingEvent[], status: Tracking['status'] = 'OUT_FOR_DELIVERY') =>
  makeTracking({ status, events: [...events].reverse() });

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

// ----------------------------------------------------------------------------- tests

describe('TrackingStreamSync', () => {
  it('buffers events received during the snapshot GET and applies them after it', async () => {
    const h = harness();
    h.sync.start();
    expect(h.states).toEqual(['connecting']);

    h.current.open();
    // e2 happens while the GET is in flight: it may or may not be in the snapshot.
    h.current.status(update(event('e2', 2)));
    h.current.status(update(event('e3', 3)));
    expect(h.cache).toBeUndefined();

    h.pendingSnapshot.resolve(tracking([event('e1', 1), event('e2', 2)]));
    await vi.runAllTimersAsync();

    expect(h.ids()).toEqual(['e3', 'e2', 'e1']); // e2 once, e3 not lost
    expect(h.states.at(-1)).toBe('live');
  });

  it('applies events directly once live', async () => {
    const h = harness();
    h.sync.start();
    h.current.open();
    h.pendingSnapshot.resolve(tracking([event('e1', 1)]));
    await vi.runAllTimersAsync();

    h.current.status(update(event('e2', 2)));
    h.current.status(update(event('e2', 2))); // duplicate delivery
    expect(h.ids()).toEqual(['e2', 'e1']);
  });

  it('recovers updates missed while disconnected, without duplicates', async () => {
    const h = harness();
    h.sync.start();
    h.current.open();
    h.pendingSnapshot.resolve(tracking([event('e1', 1)]));
    await vi.runAllTimersAsync();
    h.current.status(update(event('e2', 2)));

    // Server hangs up. e3 and e4 happen while we are away.
    const old = h.current;
    old.drop();
    expect(old.closed).toBe(true);
    expect(h.states.at(-1)).toBe('reconnecting');

    await vi.advanceTimersByTimeAsync(500); // first backoff step
    expect(h.connections).toHaveLength(2);
    h.current.open();
    h.current.status(update(event('e5', 5))); // arrives during the resync GET
    h.pendingSnapshot.resolve(
      tracking([event('e1', 1), event('e2', 2), event('e3', 3), event('e4', 4), event('e5', 5)]),
    );
    await vi.runAllTimersAsync();

    expect(h.ids()).toEqual(['e5', 'e4', 'e3', 'e2', 'e1']);
    expect(h.states.at(-1)).toBe('live');
  });

  it('ignores late messages from a connection it already dropped', async () => {
    const h = harness();
    h.sync.start();
    h.current.open();
    h.pendingSnapshot.resolve(tracking([event('e1', 1)]));
    await vi.runAllTimersAsync();

    const old = h.current;
    old.drop();
    old.status(update(event('ghost', 9)));
    old.location(99, '2026-11-28T16:09:00Z');
    expect(h.ids()).toEqual(['e1']);
    expect(h.positions).toEqual([]);
  });

  it('retries with growing backoff when the handshake or the snapshot fails', async () => {
    const h = harness();
    h.sync.start();

    h.current.drop(); // handshake 503
    await vi.advanceTimersByTimeAsync(499);
    expect(h.connections).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.connections).toHaveLength(2);

    h.current.open();
    h.pendingSnapshot.reject(new ApiError('server', 503, 'SERVICE_UNAVAILABLE'));
    await vi.advanceTimersByTimeAsync(0);
    expect(h.current.closed).toBe(true);
    await vi.advanceTimersByTimeAsync(999); // second attempt waits 1 s
    expect(h.connections).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.connections).toHaveLength(3);

    // A successful sync resets the backoff.
    h.current.open();
    h.pendingSnapshot.resolve(tracking([event('e1', 1)]));
    await vi.runAllTimersAsync();
    h.current.drop();
    await vi.advanceTimersByTimeAsync(500);
    expect(h.connections).toHaveLength(4);
  });

  it('drops a snapshot that resolves after its connection died', async () => {
    const h = harness();
    h.sync.start();
    h.current.open();
    const stale = h.pendingSnapshot;
    h.current.status(update(event('e2', 2)));
    h.current.drop();
    stale.resolve(tracking([event('e1', 1)]));
    await vi.advanceTimersByTimeAsync(0);
    // The buffer of the dead cycle was discarded and not replayed on the stale snapshot.
    expect(h.ids()).toEqual(['e1']);
    expect(h.states.at(-1)).toBe('reconnecting');
  });

  it('stops once the package is delivered', async () => {
    const h = harness();
    h.sync.start();
    h.current.open();
    h.pendingSnapshot.resolve(tracking([event('e1', 1)]));
    await vi.runAllTimersAsync();

    h.current.status(update(event('e2', 2, 'DELIVERED'), 'DELIVERED'));
    expect(h.cache?.status).toBe('DELIVERED');
    expect(h.current.closed).toBe(true);
    expect(h.states.at(-1)).toBe('closed');
    await vi.runAllTimersAsync();
    expect(h.connections).toHaveLength(1);
  });

  it('stops if the snapshot shows it was delivered while we were away', async () => {
    const h = harness();
    h.sync.start();
    h.current.open();
    h.pendingSnapshot.resolve(tracking([event('e1', 1), event('e2', 2, 'DELIVERED')], 'DELIVERED'));
    await vi.runAllTimersAsync();
    expect(h.states.at(-1)).toBe('closed');
  });

  it('gives up on a tracking that no longer exists', async () => {
    const h = harness();
    h.sync.start();
    h.current.open();
    h.pendingSnapshot.reject(new ApiError('notFound', 404, 'TRACKING_NOT_FOUND'));
    await vi.runAllTimersAsync();
    expect(h.states.at(-1)).toBe('closed');
    expect(h.connections).toHaveLength(1);
  });

  it('disconnects while suspended and resyncs on resume', async () => {
    const h = harness();
    h.sync.start();
    h.current.open();
    h.pendingSnapshot.resolve(tracking([event('e1', 1)]));
    await vi.runAllTimersAsync();

    h.sync.suspend('paused');
    expect(h.current.closed).toBe(true);
    expect(h.states.at(-1)).toBe('paused');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(h.connections).toHaveLength(1); // no reconnect while hidden

    h.sync.resume();
    expect(h.connections).toHaveLength(2); // immediately, no backoff
    h.current.open();
    h.pendingSnapshot.resolve(tracking([event('e1', 1), event('e2', 2)]));
    await vi.runAllTimersAsync();
    expect(h.ids()).toEqual(['e2', 'e1']);
  });

  describe('driver position', () => {
    it('keeps the newest position by its own timestamp', async () => {
      const h = harness();
      h.sync.start();
      h.current.location(1, '2026-11-28T16:00:04Z');
      h.current.location(2, '2026-11-28T16:00:08Z');
      h.current.location(1.5, '2026-11-28T16:00:06Z'); // out of order
      h.current.location(2, '2026-11-28T16:00:08Z'); // duplicate
      expect(h.positions.map((p) => p.lat)).toEqual([1, 2]);
    });

    it('seeds the position from the snapshot only if the stream has not sent one', async () => {
      const h = harness();
      h.sync.start();
      h.current.open();
      h.pendingSnapshot.resolve(
        makeTracking({
          events: [event('e1', 1)],
          driver: { firstName: 'Dana', vehicle: 'Van', position: { lat: 7, lng: 7 } },
        }),
      );
      await vi.runAllTimersAsync();
      expect(h.positions).toEqual([{ lat: 7, lng: 7 }]);

      h.current.drop();
      await vi.advanceTimersByTimeAsync(500);
      h.current.location(8, '2026-11-28T16:10:00Z'); // fresher than the coming snapshot
      h.current.open();
      h.pendingSnapshot.resolve(
        makeTracking({
          events: [event('e1', 1)],
          driver: { firstName: 'Dana', vehicle: 'Van', position: { lat: 7.5, lng: 7 } },
        }),
      );
      await vi.runAllTimersAsync();
      expect(h.positions.map((p) => p.lat)).toEqual([7, 8]);
    });
  });
});
