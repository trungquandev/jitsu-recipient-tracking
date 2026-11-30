import { Link } from 'react-router';
import type { ApiError } from '../../api/errors';
import { useI18n } from '../../i18n/I18nProvider';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Skeleton } from '../../ui/Skeleton';
import { Spinner } from '../../ui/Spinner';
import styles from './Tracking.module.css';

/** Skeleton of the page, plus a reassuring line once automatic retries have started. */
export function TrackingLoading({ retrying }: { retrying: boolean }) {
  const { t } = useI18n();
  return (
    <div className={styles.loading} aria-busy="true">
      <p role="status" className={retrying ? styles.slow : 'visually-hidden'}>
        {retrying && <Spinner />}
        {retrying ? t('tracking.slow') : t('tracking.loading')}
      </p>
      <Skeleton height={168} />
      <Skeleton height={56} />
      <Skeleton height={220} />
    </div>
  );
}

export function TrackingNotFound({ code }: { code: string }) {
  const { t } = useI18n();
  return (
    <div className={styles.state}>
      <Card>
        <h1 className={styles.stateTitle}>{t('tracking.notFound.title', { code })}</h1>
        <p>{t('tracking.notFound.body')}</p>
        <div className={styles.stateActions}>
          <Link to={`/?code=${encodeURIComponent(code)}`}>{t('tracking.otherCode')}</Link>
        </div>
      </Card>
    </div>
  );
}

export function InvalidTrackingCode({ value }: { value: string }) {
  const { t } = useI18n();
  return (
    <div className={styles.state}>
      <Card>
        <h1 className={styles.stateTitle}>{t('tracking.invalid.title', { code: value })}</h1>
        <p>{t('tracking.invalid.body')}</p>
        <div className={styles.stateActions}>
          <Link to="/">{t('tracking.otherCode')}</Link>
        </div>
      </Card>
    </div>
  );
}

export function TrackingLoadError({
  error,
  retrying,
  onRetry,
}: {
  error: ApiError | Error;
  retrying: boolean;
  onRetry: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className={styles.state}>
      <Card>
        <h1 className={styles.stateTitle}>{t('tracking.error.title')}</h1>
        <p>{t('tracking.error.body')}</p>
        <div className={styles.stateActions}>
          <Button onClick={onRetry} loading={retrying}>
            {t('tracking.retry')}
          </Button>
          <Link to="/" style={{ alignSelf: 'center' }}>
            {t('tracking.otherCode')}
          </Link>
        </div>
        <p className="visually-hidden">{error.message}</p>
      </Card>
    </div>
  );
}
