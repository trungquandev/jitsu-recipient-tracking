import type {
  LocationStreamEventDto,
  StatusStreamEventDto,
  TrackingDto,
  TrackingEventDto,
} from '../../src/api/contract.ts';
import type { MockRecord } from './seed.ts';

export type StreamMessage =
  | { event: 'location'; data: LocationStreamEventDto }
  | { event: 'status'; data: StatusStreamEventDto };

type Listener = (message: StreamMessage) => void;

/**
 * In-memory "database" plus a per-tracking pub/sub channel.
 *
 * State lives here, not in the stream connections: a dropped SSE connection does not pause the
 * simulation, so a client that reconnects really has missed updates and must resync. That is
 * the behaviour the frontend needs to be tested against.
 */
export class TrackingStore {
  private records = new Map<string, MockRecord>();
  private listeners = new Map<string, Set<Listener>>();

  constructor(private readonly seed: () => MockRecord[]) {
    this.reset();
  }

  reset(): void {
    this.records = new Map(this.seed().map((r) => [r.tracking.tracking_code, r]));
  }

  get(code: string): MockRecord | undefined {
    return this.records.get(code.toUpperCase());
  }

  all(): MockRecord[] {
    return [...this.records.values()];
  }

  subscribe(code: string, listener: Listener): () => void {
    const key = code.toUpperCase();
    let set = this.listeners.get(key);
    if (!set) {
      set = new Set();
      this.listeners.set(key, set);
    }
    set.add(listener);
    return () => {
      set.delete(listener);
    };
  }

  publish(code: string, message: StreamMessage): void {
    for (const listener of this.listeners.get(code.toUpperCase()) ?? []) listener(message);
  }

  /**
   * Appends an event to the timeline (kept newest first) and broadcasts it as a `status`
   * stream event, the same way for simulator transitions and recipient actions.
   */
  appendEvent(record: MockRecord, event: TrackingEventDto): void {
    const tracking = record.tracking;
    tracking.events = [event, ...tracking.events].sort((a, b) =>
      b.timestamp.localeCompare(a.timestamp),
    );
    this.publish(tracking.tracking_code, {
      event: 'status',
      data: {
        status: tracking.status,
        event,
        // The contract allows the stream to carry the POD; the client must not leak it.
        ...(tracking.proof_of_delivery ? { proof_of_delivery: tracking.proof_of_delivery } : {}),
      },
    });
  }
}

export function snapshot(record: MockRecord): TrackingDto {
  return structuredClone(record.tracking);
}
