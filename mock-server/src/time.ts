/**
 * Small zone-aware helpers for the mock. The mock needs to answer questions like "what UTC
 * instant is 2:00 PM on 2026-12-01 in Los Angeles?" to build realistic delivery windows.
 * Implemented on top of Intl so the mock has no date library dependency.
 */

const partsFormatterCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = partsFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    partsFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function wallClockAt(epochMs: number, timeZone: string): WallClock {
  const parts = Object.fromEntries(
    partsFormatter(timeZone)
      .formatToParts(new Date(epochMs))
      .map((p) => [p.type, p.value]),
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** Offset of `timeZone` from UTC at the given instant, in ms (e.g. -8h for PST). */
function zoneOffsetMs(epochMs: number, timeZone: string): number {
  const w = wallClockAt(epochMs, timeZone);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(epochMs / 1000) * 1000;
}

/** "YYYY-MM-DD" of the given instant as seen in `timeZone`. */
export function calendarDateIn(epochMs: number, timeZone: string): string {
  const w = wallClockAt(epochMs, timeZone);
  return `${w.year}-${String(w.month).padStart(2, '0')}-${String(w.day).padStart(2, '0')}`;
}

export function addDays(calendarDate: string, days: number): string {
  const [y, m, d] = calendarDate.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Day of week (0 = Sunday) of a calendar date, independent of any zone. */
export function dayOfWeek(calendarDate: string): number {
  const [y, m, d] = calendarDate.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * Converts a wall-clock time in `timeZone` to a UTC instant. Two passes handle DST: the offset
 * guessed from the naive instant may differ from the offset at the real instant.
 */
export function zonedTimeToUtc(
  calendarDate: string,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const [y, m, d] = calendarDate.split('-').map(Number) as [number, number, number];
  const naive = Date.UTC(y, m - 1, d, hour, minute);
  const firstGuess = naive - zoneOffsetMs(naive, timeZone);
  const corrected = naive - zoneOffsetMs(firstGuess, timeZone);
  return new Date(corrected);
}

export function hourIn(epochMs: number, timeZone: string): { hour: number; minute: number } {
  const w = wallClockAt(epochMs, timeZone);
  return { hour: w.hour, minute: w.minute };
}

export function toIso(date: Date | number): string {
  return new Date(date).toISOString().replace(/\.\d{3}Z$/, 'Z');
}
