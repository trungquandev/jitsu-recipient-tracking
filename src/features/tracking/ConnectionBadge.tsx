import type { LiveConnection } from '../../data/useLiveTracking';
import { useI18n } from '../../i18n/I18nProvider';
import styles from './Tracking.module.css';

/**
 * Visual indicator only. Deliberately not a live region: the server drops the stream every
 * 30-60 s and reconnecting is usually invisible to the user, so announcing it would be noise.
 */
export function ConnectionBadge({ connection }: { connection: LiveConnection }) {
  const { t } = useI18n();
  if (connection === 'idle') return null;
  const label = t(`connection.${connection}`);
  return (
    <span className={styles.badge} title={t('connection.hint')}>
      <span
        className={[styles.dot, connection === 'live' && styles.dotLive].filter(Boolean).join(' ')}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}
