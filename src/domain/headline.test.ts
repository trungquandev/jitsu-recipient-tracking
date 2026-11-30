import { describe, expect, it } from 'vitest';
import { selectHeadline } from './headline';
import type { Tracking } from './tracking';

const base: Pick<Tracking, 'status' | 'driver' | 'events' | 'eta'> = {
  status: 'OUT_FOR_DELIVERY',
  driver: { firstName: 'Dana', vehicle: 'Van', position: null },
  events: [],
  eta: { start: '2026-11-28T22:00:00Z', end: '2026-11-29T00:00:00Z' },
};
const during = Date.parse('2026-11-28T23:00:00Z');

describe('selectHeadline', () => {
  it('names the driver once they are visible', () => {
    expect(selectHeadline(base, { now: during, driverVisible: true })).toEqual({
      kind: 'driverOnTheWay',
      driverName: 'Dana',
    });
  });

  it('falls back to the window while the driver is not visible yet', () => {
    expect(selectHeadline(base, { now: during, driverVisible: false })).toEqual({
      kind: 'arriving',
    });
  });

  it('admits being late after the window has passed', () => {
    expect(
      selectHeadline(base, { now: Date.parse('2026-11-29T01:00:00Z'), driverVisible: false }),
    ).toEqual({ kind: 'runningLate' });
  });

  it('uses the latest DELIVERED event time', () => {
    const delivered = {
      ...base,
      status: 'DELIVERED' as const,
      events: [
        {
          id: '2',
          type: 'DELIVERED' as const,
          timestamp: '2026-11-28T19:42:00Z',
          description: '',
          location: null,
        },
      ],
    };
    expect(selectHeadline(delivered, { now: during, driverVisible: false })).toEqual({
      kind: 'delivered',
      at: '2026-11-28T19:42:00Z',
    });
  });
});
