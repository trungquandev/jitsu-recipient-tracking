/**
 * Pure merge rules for combining snapshots (GET) and live updates (stream) without missing or
 * duplicating anything. Every rule is idempotent, so applying the same input twice is a no-op;
 * that is what makes "replay everything after a reconnect" safe.
 *
 * 1. Events are identified by `id`: an event already in the timeline is ignored.
 * 2. The timeline is append-only and kept newest first.
 * 3. `status` follows the newest event. An event older than what we already know (a late or
 *    replayed one) is added to the timeline but does not move the status backwards.
 * 4. A snapshot replaces the public data, except events we already showed that it does not
 *    contain yet: those arrived over the stream after the snapshot was taken (a race), so they
 *    are kept, together with the status they implied.
 */
import type { DriverLocation, StatusUpdate, Tracking, TrackingEvent } from '../domain/tracking';

const newestFirst = (a: TrackingEvent, b: TrackingEvent) =>
  Date.parse(b.timestamp) - Date.parse(a.timestamp);

export function applyStatusUpdate(tracking: Tracking, update: StatusUpdate): Tracking {
  if (tracking.events.some((e) => e.id === update.event.id)) return tracking;

  const newestKnown = tracking.events[0];
  const isNewest =
    !newestKnown || Date.parse(update.event.timestamp) >= Date.parse(newestKnown.timestamp);
  const events = [...tracking.events, update.event].sort(newestFirst);
  if (!isNewest) return { ...tracking, events };

  return {
    ...tracking,
    events,
    status: update.status,
    hasProofOfDelivery: update.hasProofOfDelivery || tracking.hasProofOfDelivery,
  };
}

export function mergeSnapshot(previous: Tracking | undefined, next: Tracking): Tracking {
  if (!previous || previous.code !== next.code) return next;
  const inSnapshot = new Set(next.events.map((e) => e.id));
  const onlyInPrevious = previous.events.filter((e) => !inSnapshot.has(e.id));
  if (onlyInPrevious.length === 0) return next;

  const events = [...next.events, ...onlyInPrevious].sort(newestFirst);
  const newestCameFromStream = onlyInPrevious.some((e) => e.id === events[0]?.id);
  return newestCameFromStream
    ? {
        ...next,
        events,
        status: previous.status,
        hasProofOfDelivery: previous.hasProofOfDelivery || next.hasProofOfDelivery,
      }
    : { ...next, events };
}

/** Driver positions are last-write-wins by their own timestamp. */
export function isNewerLocation(
  current: Pick<DriverLocation, 'at'> | null,
  incoming: DriverLocation,
): boolean {
  return current === null || Date.parse(incoming.at) > Date.parse(current.at);
}
