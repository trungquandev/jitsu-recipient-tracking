import { describe, expect, it } from 'vitest';
import { makeEvent, makeTracking } from '../test/fixtures';
import { applyStatusUpdate, isNewerLocation, mergeSnapshot } from './reconcile';

const base = makeTracking({
  status: 'OUT_FOR_DELIVERY',
  events: [
    makeEvent({ id: 'e2', type: 'OUT_FOR_DELIVERY', timestamp: '2026-11-28T16:00:00Z' }),
    makeEvent({ id: 'e1', type: 'AT_WAREHOUSE', timestamp: '2026-11-28T08:00:00Z' }),
  ],
});
const delivered = {
  status: 'DELIVERED' as const,
  event: makeEvent({ id: 'e3', type: 'DELIVERED', timestamp: '2026-11-28T18:00:00Z' }),
  hasProofOfDelivery: true,
};

describe('applyStatusUpdate', () => {
  it('adds the event on top and moves the status', () => {
    const next = applyStatusUpdate(base, delivered);
    expect(next.status).toBe('DELIVERED');
    expect(next.hasProofOfDelivery).toBe(true);
    expect(next.events.map((e) => e.id)).toEqual(['e3', 'e2', 'e1']);
  });

  it('ignores an event it already has (same object back, no re-render)', () => {
    const once = applyStatusUpdate(base, delivered);
    expect(applyStatusUpdate(once, delivered)).toBe(once);
  });

  it('does not move the status backwards for a late event', () => {
    const late = {
      status: 'AT_WAREHOUSE' as const,
      event: makeEvent({ id: 'e0', type: 'AT_WAREHOUSE', timestamp: '2026-11-28T07:00:00Z' }),
      hasProofOfDelivery: false,
    };
    const next = applyStatusUpdate(base, late);
    expect(next.status).toBe('OUT_FOR_DELIVERY');
    expect(next.events.map((e) => e.id)).toEqual(['e2', 'e1', 'e0']);
  });
});

describe('mergeSnapshot', () => {
  it('takes the snapshot when it knows everything we know', () => {
    const snapshot = makeTracking({ ...base, rescheduleCount: 1 });
    expect(mergeSnapshot(base, snapshot)).toBe(snapshot);
  });

  it('keeps a stream event that raced ahead of an older snapshot', () => {
    const afterStream = applyStatusUpdate(base, delivered);
    const staleSnapshot = makeTracking({ ...base }); // fetched just before e3 happened
    const merged = mergeSnapshot(afterStream, staleSnapshot);
    expect(merged.events.map((e) => e.id)).toEqual(['e3', 'e2', 'e1']);
    expect(merged.status).toBe('DELIVERED');
  });

  it('does not let a stale poll undo a reschedule that just succeeded', () => {
    const rescheduled = makeTracking({
      ...base,
      status: 'AT_WAREHOUSE',
      rescheduleCount: 1,
      eta: { start: '2026-12-01T22:00:00Z', end: '2026-12-02T00:00:00Z' },
      availableDates: ['2026-12-02'],
      events: [
        makeEvent({ id: 'r1', type: 'RESCHEDULED', timestamp: '2026-11-28T17:00:00Z' }),
        ...base.events,
      ],
    });
    const pollFromBefore = makeTracking({ ...base, status: 'AT_WAREHOUSE' }); // count 0, old window
    const merged = mergeSnapshot(rescheduled, pollFromBefore);
    expect(merged.rescheduleCount).toBe(1);
    expect(merged.eta).toEqual(rescheduled.eta);
    expect(merged.availableDates).toEqual(['2026-12-02']);
  });

  it('never mixes two different trackings', () => {
    const other = makeTracking({ code: 'JT-2', events: [] });
    expect(mergeSnapshot(base, other)).toBe(other);
  });
});

describe('isNewerLocation', () => {
  const at = (iso: string) => ({ lat: 1, lng: 1, at: iso });
  it('accepts the first and newer positions only', () => {
    expect(isNewerLocation(null, at('2026-11-28T10:00:00Z'))).toBe(true);
    expect(isNewerLocation(at('2026-11-28T10:00:00Z'), at('2026-11-28T10:00:04Z'))).toBe(true);
    expect(isNewerLocation(at('2026-11-28T10:00:04Z'), at('2026-11-28T10:00:00Z'))).toBe(false);
    expect(isNewerLocation(at('2026-11-28T10:00:04Z'), at('2026-11-28T10:00:04Z'))).toBe(false);
  });
});
