import { formatEventTime } from '../../domain/datetime';
import type { TrackingEvent } from '../../domain/tracking';
import { useI18n } from '../../i18n/I18nProvider';
import { useDateContext } from '../../i18n/useDateContext';
import { Card } from '../../ui/Card';
import styles from './Tracking.module.css';

export function Timeline({ events }: { events: TrackingEvent[] }) {
  const { t } = useI18n();
  const ctx = useDateContext();
  return (
    <Card title={t('timeline.title')}>
      <ol className={styles.timeline}>
        {events.map((event, index) => (
          <li
            key={event.id}
            className={[
              styles.event,
              index === 0 && styles.eventLatest,
              event.type === 'FAILED_ATTEMPT' && styles.eventFailed,
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span className={styles.eventTitle}>{t(`status.${event.type}`)}</span>
            <span className={styles.eventMeta}>
              <time dateTime={event.timestamp}>{formatEventTime(event.timestamp, ctx)}</time>
              {event.location && ` · ${event.location}`}
            </span>
            {event.description && (
              <span className={styles.eventDescription}>{event.description}</span>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
