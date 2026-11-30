import { pointAlongRoute } from './route.ts';
import { ev, type DeliveryPlan, type MockRecord } from './seed.ts';
import type { TrackingStore } from './store.ts';
import { toIso } from './time.ts';

export interface SimulatorOptions {
  speed: number;
  tickMs: number;
  assetBaseUrl: string;
  now: () => number;
}

/**
 * Drives OUT_FOR_DELIVERY packages forward in (simulated) time: dispatch, driver becoming
 * visible, moving every few seconds, and finally delivering with a proof of delivery.
 *
 * It runs on its own timer and mutates the store, completely independent of whether anyone is
 * connected to the stream. Pure `step()` keeps it testable without real timers.
 */
export class DeliverySimulator {
  private simulatedMs = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly store: TrackingStore,
    private readonly options: SimulatorOptions,
  ) {}

  start(): void {
    this.stop();
    this.timer = setInterval(
      () => this.step(this.options.tickMs * this.options.speed),
      this.options.tickMs,
    );
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  reset(): void {
    this.simulatedMs = 0;
  }

  /** Advances the simulation by `simulatedDeltaMs` and applies every transition that is due. */
  step(simulatedDeltaMs: number): void {
    this.simulatedMs += simulatedDeltaMs;
    for (const record of this.store.all()) {
      if (record.plan) this.advance(record, record.plan);
    }
  }

  private advance(record: MockRecord, plan: DeliveryPlan): void {
    const t = this.simulatedMs;
    const tracking = record.tracking;

    if (
      tracking.status === 'AT_WAREHOUSE' &&
      plan.dispatchAt !== undefined &&
      t >= plan.dispatchAt
    ) {
      tracking.status = 'OUT_FOR_DELIVERY';
      tracking.driver = { ...plan.driver, lat: null, lng: null };
      tracking.available_dates = [];
      this.store.appendEvent(
        record,
        ev('OUT_FOR_DELIVERY', toIso(this.options.now()), 'Out for delivery', 'San Francisco, CA'),
      );
    }

    if (tracking.status !== 'OUT_FOR_DELIVERY') return;

    if (t >= plan.arriveAt) {
      this.deliver(record, plan);
      return;
    }

    if (t < plan.revealAt) return;
    const due = plan.lastLocationAt === undefined || t - plan.lastLocationAt >= plan.locationEvery;
    if (!due) return;

    plan.lastLocationAt = t;
    const progress = (t - plan.revealAt) / (plan.arriveAt - plan.revealAt);
    const position = pointAlongRoute(plan.route, progress);
    tracking.driver = { ...plan.driver, ...position };
    this.store.publish(tracking.tracking_code, {
      event: 'location',
      data: { ...position, at: toIso(this.options.now()) },
    });
  }

  private deliver(record: MockRecord, plan: DeliveryPlan): void {
    const tracking = record.tracking;
    const deliveredAt = toIso(this.options.now());
    tracking.status = 'DELIVERED';
    tracking.driver = { ...plan.driver, lat: null, lng: null };
    tracking.available_dates = [];
    tracking.proof_of_delivery = {
      photo_url: `${this.options.assetBaseUrl}/assets/pod/${tracking.tracking_code}.svg`,
      received_by: plan.receivedBy,
      delivered_at: deliveredAt,
    };
    this.store.appendEvent(
      record,
      // Public timeline text: must not repeat who received it, that is part of the private POD.
      ev('DELIVERED', deliveredAt, 'Package delivered', 'San Francisco, CA'),
    );
  }
}
