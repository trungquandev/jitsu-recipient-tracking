import { Link } from 'react-router';
import styles from '../features/tracking/Tracking.module.css';
import { useI18n } from '../i18n/I18nProvider';
import { Card } from '../ui/Card';
import { PageShell } from './PageShell';

/** Unknown routes: same card layout as the tracking page's "not found" state. */
export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <PageShell>
      <div className={styles.state}>
        <Card>
          <h1 className={styles.stateTitle}>{t('notFound.title')}</h1>
          <div className={styles.stateActions}>
            <Link to="/">{t('notFound.back')}</Link>
          </div>
        </Card>
      </div>
    </PageShell>
  );
}
