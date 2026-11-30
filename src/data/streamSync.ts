/**
 * Keeps one tracking in sync with the live stream, across drops, without missing or
 * duplicating updates. Framework-agnostic (no React, no TanStack) so it can be unit tested with
 * fake timers and a fake transport; `useLiveTracking` wires it to the query cache.
 *
 * The contract has no event ids or Last-Event-ID, so the server cannot replay what we missed
 * while disconnected. Every (re)connection therefore runs the same cycle:
 *
 *   1. open the stream           ── status events received from now on are *buffered*
 *   2. on open: GET a snapshot   ── covers everything that happened while we were away
 *   3. apply the snapshot, then replay the buffer
 *                                ── events that are already in the snapshot are ignored by id,
 *                                   newer ones are applied: no gap, no duplicate
 *   4. live: apply events as they arrive
 *
 * Opening the stream *before* fetching the snapshot is what closes the race window: an event
 * that happens during the GET is either in the snapshot or in the buffer (or both).
 *
 * Any failure in the cycle (handshake 503, snapshot 503, server hang-up every 30-60 s, network
 * loss) tears the cycle down and starts a new one after an exponential backoff with jitter.
 * Callbacks from a torn-down connection are ignored via a cycle counter, so a late message on
 * an old EventSource can never be applied twice or out of order.
 */
import { isApiError } from '../api/errors';
import type { StreamConnection, StreamHandlers } from '../api/stream';
import type { DriverLocation, LatLng, StatusUpdate, Tracking } from '../domain/tracking';
import { isNewerLocation } from './reconcile';
import { backoffDelay } from './retry';

export type ConnectionState =
  /** First connection attempt. */
  | 'connecting'
  /** Snapshot applied, receiving events. */
  | 'live'
  /** Lost the connection; waiting for the next attempt. */
  | 'reconnecting'
  /** Deliberately disconnected while the page is hidden. */
  | 'paused'
  /** The browser reports no network; will resume when it comes back. */
  | 'offline'
  /** Stopped: unmounted, or nothing left to stream (delivered). */
  | 'closed';

export interface StreamSyncOptions {
  open(handlers: StreamHandlers): StreamConnection;
  /** GET the current tracking and store it (in our case: through the query cache). */
  fetchSnapshot(): Promise<Tracking>;
  applyStatusUpdate(update: StatusUpdate): void;
  applyDriverPosition(position: LatLng): void;
  /** True once there is nothing left to stream (e.g. the package was delivered). */
  isFinished(): boolean;
  onStateChange(state: ConnectionState): void;
  setTimeout?: (fn: () => void, ms: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
  random?: () => number;
}

export class TrackingStreamSync {
  private state: ConnectionState = 'closed';
  private cycle = 0;
  private connection: StreamConnection | null = null;
  private retryHandle: unknown = null;
  private attempt = 0;
  private everLive = false;
  private running = false;
  private suspendedAs: 'paused' | 'offline' | null = null;

  private synced = false;
  private buffer: StatusUpdate[] = [];
  private locationSeenThisCycle = false;
  private lastLocation: DriverLocation | null = null;

  private readonly schedule: (fn: () => void, ms: number) => unknown;
  private readonly cancel: (handle: unknown) => void;

  constructor(private readonly options: StreamSyncOptions) {
    this.schedule = options.setTimeout ?? ((fn, ms) => globalThis.setTimeout(fn, ms));
    this.cancel =
      options.clearTimeout ??
      ((handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>));
  }

  get connectionState(): ConnectionState {
    return this.state;
  }

  /** Starts syncing, or starts suspended when the page is already hidden or offline. */
  start(suspended: 'paused' | 'offline' | null = null): void {
    if (this.running) return;
    this.running = true;
    this.suspendedAs = suspended;
    if (suspended) this.setState(suspended);
    else this.connect();
  }

  stop(): void {
    this.running = false;
    this.teardown();
    this.setState('closed');
  }

  /** Disconnect on purpose (tab hidden / offline). `resume` resyncs from scratch. */
  suspend(reason: 'paused' | 'offline'): void {
    if (!this.running) return;
    this.suspendedAs = reason;
    this.teardown();
    this.setState(reason);
  }

  resume(): void {
    if (!this.running || this.suspendedAs === null) return;
    this.suspendedAs = null;
    this.attempt = 0;
    this.connect();
  }

  // --------------------------------------------------------------------------- cycle

  private connect(): void {
    this.teardown();
    const cycle = this.cycle;
    const isCurrent = () => cycle === this.cycle && this.running && this.suspendedAs === null;
    this.setState(this.everLive ? 'reconnecting' : 'connecting');

    this.connection = this.options.open({
      onOpen: () => {
        if (isCurrent()) void this.resync(cycle);
      },
      onStatus: (update) => {
        if (!isCurrent()) return;
        if (this.synced) this.applyLive(update);
        else this.buffer.push(update);
      },
      onLocation: (location) => {
        if (isCurrent()) this.acceptLocation(location);
      },
      onDisconnect: () => {
        if (isCurrent()) this.scheduleReconnect();
      },
    });
  }

  private async resync(cycle: number): Promise<void> {
    let snapshot: Tracking;
    try {
      snapshot = await this.options.fetchSnapshot();
    } catch (error) {
      if (cycle !== this.cycle) return;
      if (isApiError(error) && error.kind === 'notFound') this.stop();
      else this.scheduleReconnect();
      return;
    }
    // Dropped while the GET was in flight: the next cycle will fetch again.
    if (cycle !== this.cycle) return;

    if (!this.locationSeenThisCycle && snapshot.driver?.position) {
      this.options.applyDriverPosition(snapshot.driver.position);
    }
    const buffered = this.buffer;
    this.buffer = [];
    this.synced = true;
    for (const update of buffered) this.options.applyStatusUpdate(update);

    this.attempt = 0;
    this.everLive = true;
    if (this.options.isFinished()) {
      this.stop();
      return;
    }
    this.setState('live');
  }

  private applyLive(update: StatusUpdate): void {
    this.options.applyStatusUpdate(update);
    if (this.options.isFinished()) this.stop();
  }

  private acceptLocation(location: DriverLocation): void {
    // Positions are applied immediately even before the snapshot: they are self-contained
    // and last-write-wins by `at`, so order and duplicates are handled here.
    if (!isNewerLocation(this.lastLocation, location)) return;
    this.lastLocation = location;
    this.locationSeenThisCycle = true;
    this.options.applyDriverPosition({ lat: location.lat, lng: location.lng });
  }

  private scheduleReconnect(): void {
    this.teardown();
    this.attempt += 1;
    this.setState('reconnecting');
    const delay = backoffDelay(this.attempt, { random: this.options.random });
    this.retryHandle = this.schedule(() => {
      this.retryHandle = null;
      if (this.running && this.suspendedAs === null) this.connect();
    }, delay);
  }

  /** Ends the current cycle. Bumping `cycle` invalidates every callback still in flight. */
  private teardown(): void {
    this.cycle += 1;
    this.connection?.close();
    this.connection = null;
    if (this.retryHandle !== null) this.cancel(this.retryHandle);
    this.retryHandle = null;
    this.synced = false;
    this.buffer = [];
    this.locationSeenThisCycle = false;
  }

  private setState(state: ConnectionState): void {
    if (state === this.state) return;
    this.state = state;
    this.options.onStateChange(state);
  }
}
