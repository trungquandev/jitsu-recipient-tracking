import { isApiError } from '../api/errors';
import { useDriverPosition, useLiveTracking } from '../data/useLiveTracking';
import { useTrackingQuery } from '../data/useTracking';
import type { Tracking } from '../domain/tracking';
import { BrandLogo } from '../features/branding/BrandLogo';
import { BrandScope } from '../features/branding/BrandScope';
import { ConnectionBadge } from '../features/tracking/ConnectionBadge';
import { StatusBadge } from '../features/tracking/StatusBadge';
import { ProgressSteps } from '../features/tracking/ProgressSteps';
import { useStatusText } from '../features/tracking/useStatusText';
import { useTrackingAnnouncements } from '../features/tracking/useTrackingAnnouncements';
import { useI18n } from '../i18n/I18nProvider';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';
import styles from './Widget.module.css';

/**
 * Compact tracking card for clients' websites. Not a copy of the page: it is composed from the
 * same hooks (query, live stream, position store), the same status wording, progress steps,
 * branding scope and announcements. Only the layout is its own.
 */
export function TrackingWidget({ code, fullPageUrl }: { code: string; fullPageUrl: string }) {
  const { t } = useI18n();
  const query = useTrackingQuery(code);
  const live = useLiveTracking(code, query.data?.status);

  if (!query.data) {
    if (query.isError) {
      const notFound = isApiError(query.error) && query.error.kind === 'notFound';
      return (
        <div className={styles.card}>
          <p className={styles.message} role="status">
            {notFound ? t('widget.notFound') : t('widget.unavailable')}
          </p>
          {!notFound && (
            <div className={styles.body}>
              <Button
                variant="secondary"
                onClick={() => void query.refetch()}
                loading={query.isFetching}
              >
                {t('tracking.retry')}
              </Button>
            </div>
          )}
        </div>
      );
    }
    return (
      <div className={styles.card} aria-busy="true">
        <span className="visually-hidden" role="status">
          {t('tracking.loading')}
        </span>
        <Skeleton height={150} />
      </div>
    );
  }

  return (
    <BrandScope branding={query.data.branding}>
      <WidgetCard tracking={query.data} live={live} fullPageUrl={fullPageUrl} />
    </BrandScope>
  );
}

function WidgetCard({
  tracking,
  live,
  fullPageUrl,
}: {
  tracking: Tracking;
  live: ReturnType<typeof useLiveTracking>;
  fullPageUrl: string;
}) {
  const { t } = useI18n();
  const driverVisible = useDriverPosition(live.positionStore, tracking) !== null;
  const text = useStatusText(tracking, driverVisible);
  useTrackingAnnouncements(tracking, driverVisible);

  return (
    <article className={styles.card} aria-labelledby="widget-title">
      <div className={styles.top}>
        <BrandLogo branding={tracking.branding} senderName={tracking.senderName} />
        <span>{tracking.code}</span>
      </div>
      <div className={styles.status}>
        <div className={styles.statusTop}>
          <StatusBadge status={tracking.status} />
          <ConnectionBadge connection={live.connection} />
        </div>
        <h1 id="widget-title" className={styles.title}>
          {text.title}
        </h1>
        <p className={styles.detail}>{text.detail}</p>
        {text.window && (
          <p className={styles.window}>
            <span className="visually-hidden">{t('detail.window')}: </span>
            {text.window}
          </p>
        )}
      </div>
      <div className={styles.body}>
        <ProgressSteps status={tracking.status} />
        <a className={styles.link} href={fullPageUrl} target="_blank" rel="noopener">
          {t('widget.viewDetails')}
          <span aria-hidden="true">&nbsp;→</span>
        </a>
      </div>
    </article>
  );
}
