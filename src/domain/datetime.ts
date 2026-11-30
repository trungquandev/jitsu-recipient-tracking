/**
 * Date and time presentation, as pure functions of (value, context).
 *
 * Rules this module enforces:
 * - Instants from the API (`eta_start`, event timestamps…) are UTC and are always shown in the
 *   recipient's zone, which is passed in explicitly (never read from the machine), so every
 *   function is deterministic and testable across zones.
 * - Calendar dates ("YYYY-MM-DD", e.g. `available_dates`) are *not* instants. Parsing them with
 *   `new Date("2026-12-01")` yields UTC midnight, which is Nov 30 in the Americas. They are
 *   formatted as calendar values, independent of any zone.
 * - Wording ("Today", "Tomorrow", "2:00 – 4:00 PM" vs "11:00 AM – 1:00 PM") comes from Intl,
 *   so it is correct for every locale without hand-written rules.
 */

export interface DateContext {
  /** Reference instant (epoch ms) used for "today" / "tomorrow". */
  now: number;
  /** IANA zone of the recipient, e.g. "Asia/Ho_Chi_Minh". */
  timeZone: string;
  /** BCP 47 locale, e.g. "en-US". */
  locale: string;
}

type Instant = string | number | Date;

const DAY_MS = 86_400_000;

// ----------------------------------------------------------------------------- formatter cache

const dateTimeFormats = new Map<string, Intl.DateTimeFormat>();
function dtf(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let format = dateTimeFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, options);
    dateTimeFormats.set(key, format);
  }
  return format;
}

const relativeFormats = new Map<string, Intl.RelativeTimeFormat>();
function rtf(locale: string): Intl.RelativeTimeFormat {
  let format = relativeFormats.get(locale);
  if (!format) {
    format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    relativeFormats.set(locale, format);
  }
  return format;
}

function toMs(value: Instant): number {
  const ms =
    value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(value);
  if (Number.isNaN(ms)) throw new RangeError(`Invalid instant: ${String(value)}`);
  return ms;
}

// ----------------------------------------------------------------------------- calendar maths

interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

function calendarDateInZone(ms: number, timeZone: string): CalendarDate {
  const parts = dtf('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(ms);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

/** Serial day number, so that differences between two calendar dates are exact day counts. */
function dayNumber(d: CalendarDate): number {
  return Date.UTC(d.year, d.month - 1, d.day) / DAY_MS;
}

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseCalendarDate(value: string): CalendarDate {
  const match = CALENDAR_DATE.exec(value);
  if (!match) throw new RangeError(`Invalid calendar date: ${value}`);
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const roundTrip = new Date(Date.UTC(date.year, date.month - 1, date.day));
  if (roundTrip.getUTCMonth() !== date.month - 1 || roundTrip.getUTCDate() !== date.day) {
    throw new RangeError(`Invalid calendar date: ${value}`);
  }
  return date;
}

/** Whole days between "today" (in ctx zone) and the day `instant` falls on (in ctx zone). */
export function dayOffset(instant: Instant, ctx: DateContext): number {
  return (
    dayNumber(calendarDateInZone(toMs(instant), ctx.timeZone)) -
    dayNumber(calendarDateInZone(ctx.now, ctx.timeZone))
  );
}

/** Whole days between "today" (in ctx zone) and a calendar date. */
export function calendarDayOffset(value: string, ctx: DateContext): number {
  return dayNumber(parseCalendarDate(value)) - dayNumber(calendarDateInZone(ctx.now, ctx.timeZone));
}

/** "YYYY-MM-DD" of today in the recipient's zone. */
export function todayCalendarDate(ctx: DateContext): string {
  const d = calendarDateInZone(ctx.now, ctx.timeZone);
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

// ----------------------------------------------------------------------------- words

function capitalize(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** "today" / "tomorrow" / "yesterday" (localized, lower case), or null further away. */
export function relativeDayWord(offset: number, locale: string): string | null {
  if (offset < -1 || offset > 1) return null;
  return rtf(locale).format(offset, 'day').toLocaleLowerCase(locale);
}

export function formatTime(instant: Instant, ctx: DateContext): string {
  return dtf(ctx.locale, { timeZone: ctx.timeZone, hour: 'numeric', minute: '2-digit' }).format(
    toMs(instant),
  );
}

/** "Wed, Dec 3" in the recipient's zone. */
export function formatShortDate(instant: Instant, ctx: DateContext): string {
  return dtf(ctx.locale, {
    timeZone: ctx.timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(toMs(instant));
}

/** "Today" / "Tomorrow" / "Yesterday", otherwise "Wed, Dec 3". */
export function formatDayLabel(instant: Instant, ctx: DateContext): string {
  const word = relativeDayWord(dayOffset(instant, ctx), ctx.locale);
  return word ? capitalize(word, ctx.locale) : formatShortDate(instant, ctx);
}

export interface TimeRangeParts {
  /** e.g. "2:00 – 4:00 PM" (shared day period written once, as the locale prefers). */
  combined: string;
  /** e.g. "2:00" — the start as it appears inside the combined range. */
  start: string;
  /** e.g. "4:00 PM" */
  end: string;
  /** Start and end format to the same time. */
  collapsed: boolean;
}

/**
 * Formats a same-day time range and also splits it into start/end pieces, so a sentence like
 * "between 2:00 and 4:00 PM" reuses the locale's own decision about when to repeat AM/PM.
 */
export function formatTimeRange(start: Instant, end: Instant, ctx: DateContext): TimeRangeParts {
  const format = dtf(ctx.locale, { timeZone: ctx.timeZone, hour: 'numeric', minute: '2-digit' });
  const parts = format.formatRangeToParts(toMs(start), toMs(end));
  const combined = parts.map((p) => p.value).join('');

  const firstStart = parts.findIndex((p) => p.source === 'startRange');
  const lastEnd = parts.findLastIndex((p) => p.source === 'endRange');
  if (firstStart === -1 || lastEnd === -1) {
    return { combined, start: combined, end: combined, collapsed: true };
  }
  let startText = '';
  let endText = '';
  parts.forEach((part, index) => {
    if (part.source === 'startRange') startText += part.value;
    else if (part.source === 'endRange') endText += part.value;
    else if (index < firstStart)
      startText += part.value; // shared prefix, e.g. day period in some locales
    else if (index > lastEnd) endText += part.value; // shared suffix, e.g. " PM"
    // shared parts between the two halves are the range separator: dropped
  });
  return { combined, start: startText.trim(), end: endText.trim(), collapsed: false };
}

/**
 * Compact delivery window, e.g. "Today, 2:00 – 4:00 PM", "Wed, Dec 3, 9:00 – 11:00 AM",
 * or across midnight "Today, 11:00 PM – Tomorrow, 1:00 AM".
 */
export function formatDeliveryWindow(start: Instant, end: Instant, ctx: DateContext): string {
  if (dayOffset(start, ctx) === dayOffset(end, ctx)) {
    return `${formatDayLabel(start, ctx)}, ${formatTimeRange(start, end, ctx).combined}`;
  }
  return `${formatDayLabel(start, ctx)}, ${formatTime(start, ctx)} – ${formatDayLabel(end, ctx)}, ${formatTime(end, ctx)}`;
}

/** Structured window for sentences such as "Arriving today between 2:00 and 4:00 PM". */
export type WindowDescription =
  | {
      kind: 'sameDay';
      /** Lower-case "today"/"tomorrow", or null when further away (use `date`). */
      relativeDay: string | null;
      date: string;
      start: string;
      end: string;
      collapsed: boolean;
    }
  | { kind: 'crossDay'; text: string };

export function describeWindow(start: Instant, end: Instant, ctx: DateContext): WindowDescription {
  const startOffset = dayOffset(start, ctx);
  if (startOffset !== dayOffset(end, ctx)) {
    return { kind: 'crossDay', text: formatDeliveryWindow(start, end, ctx) };
  }
  const range = formatTimeRange(start, end, ctx);
  return {
    kind: 'sameDay',
    relativeDay: relativeDayWord(startOffset, ctx.locale),
    date: formatShortDate(start, ctx),
    start: range.start,
    end: range.end,
    collapsed: range.collapsed,
  };
}

/** Structured instant for sentences such as "Delivered yesterday at 4:02 PM". */
export function describeInstant(
  instant: Instant,
  ctx: DateContext,
): { relativeDay: string | null; date: string; time: string } {
  return {
    relativeDay: relativeDayWord(dayOffset(instant, ctx), ctx.locale),
    date: formatShortDate(instant, ctx),
    time: formatTime(instant, ctx),
  };
}

/** Timeline timestamps: "Today, 9:14 AM", "Nov 27, 4:02 PM", or with the year when not this year. */
export function formatEventTime(instant: Instant, ctx: DateContext): string {
  const ms = toMs(instant);
  const offset = dayOffset(ms, ctx);
  if (offset >= -1 && offset <= 1) return `${formatDayLabel(ms, ctx)}, ${formatTime(ms, ctx)}`;
  const sameYear =
    calendarDateInZone(ms, ctx.timeZone).year === calendarDateInZone(ctx.now, ctx.timeZone).year;
  // Date and time formatted apart and joined like "Yesterday, 11:30 PM": one combined format
  // puts the time first in some locales (vi: "18:03 28 thg 11"), unlike the relative rows.
  const date = dtf(ctx.locale, {
    timeZone: ctx.timeZone,
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(ms);
  return `${date}, ${formatTime(ms, ctx)}`;
}

/**
 * Formats a calendar date ("2026-12-01") as "Tuesday, December 1" regardless of the viewer's
 * zone, plus "Today"/"Tomorrow" relative to the recipient's current day.
 */
export function formatCalendarDate(
  value: string,
  ctx: DateContext,
): { label: string; short: string; relative: string | null } {
  const { year, month, day } = parseCalendarDate(value);
  // UTC midnight formatted *in UTC* is that same calendar date in every viewer zone.
  const utcMidnight = Date.UTC(year, month - 1, day);
  const label = dtf(ctx.locale, {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(utcMidnight);
  const short = dtf(ctx.locale, {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(utcMidnight);
  const word = relativeDayWord(calendarDayOffset(value, ctx), ctx.locale);
  return { label, short, relative: word ? capitalize(word, ctx.locale) : null };
}
