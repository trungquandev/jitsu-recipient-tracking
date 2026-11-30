import {
  dayOffset,
  describeInstant,
  describeWindow,
  formatDeliveryWindow,
  type DateContext,
} from '../../domain/datetime';
import { selectHeadline } from '../../domain/headline';
import type { Tracking } from '../../domain/tracking';
import { useI18n, type I18n } from '../../i18n/I18nProvider';
import { useDateContext } from '../../i18n/useDateContext';

export interface StatusText {
  /** Plain-language headline, e.g. "Arriving today between 2:00 and 4:00 PM". */
  title: string;
  /** One supporting sentence. */
  detail: string;
  /** Compact window ("Today, 2:00 – 4:00 PM") while it is still relevant. */
  window: string | null;
}

function arriving(t: I18n['t'], tracking: Tracking, ctx: DateContext): string {
  const w = describeWindow(tracking.eta.start, tracking.eta.end, ctx);
  if (w.kind === 'crossDay') return t('headline.arriving.crossDay', { window: w.text });
  if (w.collapsed) {
    return w.relativeDay
      ? t('headline.arriving.relativeAround', { day: w.relativeDay, time: w.start })
      : t('headline.arriving.dateAround', { date: w.date, time: w.start });
  }
  return w.relativeDay
    ? t('headline.arriving.relative', { day: w.relativeDay, start: w.start, end: w.end })
    : t('headline.arriving.date', { date: w.date, start: w.start, end: w.end });
}

function when(t: I18n['t'], instant: string, ctx: DateContext): string {
  const d = describeInstant(instant, ctx);
  return d.relativeDay
    ? t('when.relative', { day: d.relativeDay, time: d.time })
    : t('when.date', { date: d.date, time: d.time });
}

function lowerFirst(text: string, locale: string) {
  return text.charAt(0).toLocaleLowerCase(locale) + text.slice(1);
}

/** Pure function of (tracking, driver visibility, language, clock): shared by page and widget. */
export function statusText(
  tracking: Tracking,
  driverVisible: boolean,
  { t }: Pick<I18n, 't'>,
  ctx: DateContext,
): StatusText {
  const headline = selectHeadline(tracking, { now: ctx.now, driverVisible });
  const sender = tracking.senderName;
  const window = formatDeliveryWindow(tracking.eta.start, tracking.eta.end, ctx);

  switch (headline.kind) {
    case 'arriving':
      return {
        title: arriving(t, tracking, ctx),
        detail: t(`detail.${tracking.status}`, { sender }),
        window,
      };
    case 'driverOnTheWay':
      return {
        title: t('headline.driverOnTheWay', { name: headline.driverName }),
        detail: arriving(t, tracking, ctx),
        window,
      };
    case 'runningLate':
      return {
        title: t('headline.runningLate'),
        detail: t('detail.runningLate', { window: lowerFirst(window, ctx.locale) }),
        window,
      };
    case 'delivered': {
      let title = t('headline.delivered.unknown');
      if (headline.at) {
        const d = describeInstant(headline.at, ctx);
        title =
          dayOffset(headline.at, ctx) === 0
            ? t('headline.delivered.today', { time: d.time })
            : d.relativeDay
              ? t('headline.delivered.relative', { day: d.relativeDay, time: d.time })
              : t('headline.delivered.date', { date: d.date, time: d.time });
      }
      return { title, detail: t('detail.DELIVERED', { sender }), window: null };
    }
    case 'failedAttempt':
      return {
        title: t('headline.failedAttempt'),
        detail: t('detail.FAILED_ATTEMPT', {
          sender,
          when: headline.at ? when(t, headline.at, ctx) : '',
        }).replace(/\s+\./, '.'),
        window: null,
      };
  }
}

export function useStatusText(tracking: Tracking, driverVisible: boolean): StatusText {
  const i18n = useI18n();
  const ctx = useDateContext();
  return statusText(tracking, driverVisible, i18n, ctx);
}
