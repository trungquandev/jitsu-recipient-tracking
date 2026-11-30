import { describe, expect, it } from 'vitest';
import {
  calendarDayOffset,
  describeInstant,
  describeWindow,
  formatCalendarDate,
  formatDeliveryWindow,
  formatEventTime,
  formatTimeRange,
  type DateContext,
} from './datetime';

/** ICU uses thin / narrow no-break spaces; compare on plain spaces. */
const plain = (s: string) => s.replace(/[\u2009\u202f\u00a0]/g, ' ');

const ctx = (timeZone: string, now: string, locale = 'en-US'): DateContext => ({
  timeZone,
  now: Date.parse(now),
  locale,
});

describe('formatDeliveryWindow', () => {
  // One window, 2026-11-28 22:00Z → 2026-11-29 00:00Z, seen from around the world.
  const start = '2026-11-28T22:00:00Z';
  const end = '2026-11-29T00:00:00Z';
  const now = '2026-11-28T20:00:00Z';

  it.each([
    // zone                   expected
    ['America/Los_Angeles', 'Today, 2:00 – 4:00 PM'], // UTC-8
    ['America/New_York', 'Today, 5:00 – 7:00 PM'], // UTC-5
    ['UTC', 'Today, 10:00 PM – Tomorrow, 12:00 AM'], // crosses midnight
    ['Europe/Berlin', 'Today, 11:00 PM – Tomorrow, 1:00 AM'], // UTC+1, crosses midnight
    ['Asia/Ho_Chi_Minh', 'Today, 5:00 – 7:00 AM'], // UTC+7: it is already Nov 29 there, like the window
    ['Pacific/Kiritimati', 'Today, 12:00 – 2:00 PM'], // UTC+14
    ['Pacific/Pago_Pago', 'Today, 11:00 AM – 1:00 PM'], // UTC-11: AM/PM written twice
  ])('in %s → %s', (zone, expected) => {
    expect(plain(formatDeliveryWindow(start, end, ctx(zone, now)))).toBe(expected);
  });

  it('uses the weekday and date beyond tomorrow', () => {
    expect(
      plain(
        formatDeliveryWindow(
          '2026-12-02T17:00:00Z',
          '2026-12-02T19:00:00Z',
          ctx('America/Los_Angeles', now),
        ),
      ),
    ).toBe('Wed, Dec 2, 9:00 – 11:00 AM');
  });

  it('labels "today" by the recipient\'s calendar day, not by 24 hours from now', () => {
    // 11:30 PM in LA; a window 1 hour later is already "Tomorrow".
    const late = ctx('America/Los_Angeles', '2026-11-29T07:30:00Z');
    expect(plain(formatDeliveryWindow('2026-11-29T08:30:00Z', '2026-11-29T09:30:00Z', late))).toBe(
      'Tomorrow, 12:30 – 1:30 AM',
    );
  });

  it('shows wall-clock times across a DST change', () => {
    // US clocks fall back on 2026-11-01 at 2:00 AM: 05:00Z is 1:00 AM EDT, 07:00Z is 2:00 AM EST.
    expect(
      plain(
        formatDeliveryWindow(
          '2026-11-01T05:00:00Z',
          '2026-11-01T07:00:00Z',
          ctx('America/New_York', '2026-11-01T04:00:00Z'),
        ),
      ),
    ).toBe('Today, 1:00 – 2:00 AM');
  });

  it('localizes to Vietnamese', () => {
    expect(plain(formatDeliveryWindow(start, end, ctx('Asia/Ho_Chi_Minh', now, 'vi-VN')))).toBe(
      'Hôm nay, 05:00–07:00',
    );
    expect(
      plain(
        formatDeliveryWindow(start, end, ctx('Asia/Ho_Chi_Minh', '2026-11-28T12:00:00Z', 'vi-VN')),
      ),
    ).toBe('Ngày mai, 05:00–07:00');
  });
});

describe('formatTimeRange', () => {
  const la = ctx('America/Los_Angeles', '2026-11-28T20:00:00Z');

  it('writes a shared day period once', () => {
    const r = formatTimeRange('2026-11-28T22:00:00Z', '2026-11-29T00:00:00Z', la);
    expect(plain(r.start)).toBe('2:00');
    expect(plain(r.end)).toBe('4:00 PM');
  });

  it('keeps both day periods when they differ', () => {
    const r = formatTimeRange('2026-11-28T19:00:00Z', '2026-11-28T21:00:00Z', la);
    expect(plain(r.start)).toBe('11:00 AM');
    expect(plain(r.end)).toBe('1:00 PM');
  });

  it('collapses an empty range', () => {
    const r = formatTimeRange('2026-11-28T22:00:00Z', '2026-11-28T22:00:00Z', la);
    expect(r.collapsed).toBe(true);
    expect(plain(r.start)).toBe('2:00 PM');
  });
});

describe('describeWindow / describeInstant', () => {
  it('gives sentence-ready pieces for the headline', () => {
    const d = describeWindow(
      '2026-11-28T22:00:00Z',
      '2026-11-29T00:00:00Z',
      ctx('America/Los_Angeles', '2026-11-28T20:00:00Z'),
    );
    expect(d).toMatchObject({ kind: 'sameDay', relativeDay: 'today' });
  });

  it('describes a past instant relative to the recipient', () => {
    const d = describeInstant(
      '2026-11-28T19:42:00Z',
      ctx('America/Los_Angeles', '2026-11-29T18:00:00Z'),
    );
    expect(d.relativeDay).toBe('yesterday');
    expect(plain(d.time)).toBe('11:42 AM');
  });
});

describe('formatCalendarDate (available_dates)', () => {
  // The classic bug: new Date('2026-12-01') is UTC midnight = Nov 30 in the Americas.
  it.each(['America/Los_Angeles', 'Pacific/Pago_Pago', 'UTC', 'Asia/Tokyo', 'Pacific/Kiritimati'])(
    'shows 2026-12-01 as December 1 in %s',
    (zone) => {
      const result = formatCalendarDate('2026-12-01', ctx(zone, '2026-11-28T12:00:00Z'));
      expect(result.label).toBe('Tuesday, December 1');
    },
  );

  it("marks tomorrow relative to the recipient's own day", () => {
    // 2026-11-30 20:00Z is still Nov 30 in LA but already Dec 1 in Tokyo.
    const now = '2026-11-30T20:00:00Z';
    expect(formatCalendarDate('2026-12-01', ctx('America/Los_Angeles', now)).relative).toBe(
      'Tomorrow',
    );
    expect(formatCalendarDate('2026-12-01', ctx('Asia/Tokyo', now)).relative).toBe('Today');
  });

  it('computes exact day offsets', () => {
    expect(calendarDayOffset('2027-01-02', ctx('UTC', '2026-12-31T23:59:00Z'))).toBe(2);
  });

  it('rejects impossible dates', () => {
    expect(() => formatCalendarDate('2026-02-30', ctx('UTC', '2026-01-01T00:00:00Z'))).toThrow();
  });
});

describe('formatEventTime', () => {
  const la = ctx('America/Los_Angeles', '2026-11-28T20:00:00Z');

  it.each([
    ['2026-11-28T17:14:00Z', 'Today, 9:14 AM'],
    ['2026-11-28T07:30:00Z', 'Yesterday, 11:30 PM'],
    ['2026-11-25T00:02:00Z', 'Nov 24, 4:02 PM'],
    ['2025-06-01T12:00:00Z', 'Jun 1, 2025, 5:00 AM'],
  ])('%s → %s', (instant, expected) => {
    expect(plain(formatEventTime(instant, la))).toBe(expected);
  });

  it('keeps the date first in Vietnamese too, like the relative rows', () => {
    const vi = ctx('Asia/Ho_Chi_Minh', '2026-11-30T05:00:00Z', 'vi-VN');
    expect(plain(formatEventTime('2026-11-28T11:03:00Z', vi))).toBe('28 thg 11, 18:03');
    expect(plain(formatEventTime('2026-11-29T16:03:00Z', vi))).toBe('Hôm qua, 23:03');
  });
});
