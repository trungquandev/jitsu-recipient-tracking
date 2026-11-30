/**
 * Decides *what* the headline says for a tracking; the UI decides how to word it in the
 * current language. Kept separate so the choice is unit-testable and shared by the full page
 * and the embeddable widget.
 */
import type { Tracking } from './tracking';

export type Headline =
  | { kind: 'arriving' }
  | { kind: 'driverOnTheWay'; driverName: string }
  | { kind: 'runningLate' }
  | { kind: 'delivered'; at: string | null }
  | { kind: 'failedAttempt'; at: string | null };

export function selectHeadline(
  tracking: Pick<Tracking, 'status' | 'driver' | 'events' | 'eta'>,
  options: { now: number; driverVisible: boolean },
): Headline {
  const latest = (type: Tracking['status']) =>
    tracking.events.find((e) => e.type === type)?.timestamp ?? null;

  switch (tracking.status) {
    case 'DELIVERED':
      return { kind: 'delivered', at: latest('DELIVERED') };
    case 'FAILED_ATTEMPT':
      return { kind: 'failedAttempt', at: latest('FAILED_ATTEMPT') };
    case 'OUT_FOR_DELIVERY':
      if (options.driverVisible && tracking.driver) {
        return { kind: 'driverOnTheWay', driverName: tracking.driver.firstName };
      }
      if (options.now > Date.parse(tracking.eta.end)) return { kind: 'runningLate' };
      return { kind: 'arriving' };
    default:
      return { kind: 'arriving' };
  }
}
