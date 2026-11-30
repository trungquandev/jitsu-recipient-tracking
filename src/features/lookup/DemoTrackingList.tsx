import { Link } from 'react-router';
import { FROM_LOOKUP } from '../../app/navigation';
import { useI18n } from '../../i18n/I18nProvider';
import { Card } from '../../ui/Card';
import { StatusBadge } from '../tracking/StatusBadge';
import { DEMO_TRACKINGS } from './demoTrackings';
import styles from './LookupPage.module.css';

/** The mock's scenarios as large, scannable rows (whole row is the link). Reviewer aid. */
export function DemoTrackingList() {
  const { t, locale } = useI18n();
  return (
    <Card title={t('lookup.demoCodes')}>
      <p className={styles.demoNote}>{t('lookup.demoNote')}</p>
      <ul className={styles.demoList}>
        {DEMO_TRACKINGS.map((demo) => (
          <li key={demo.code}>
            <Link to={`/track/${demo.code}`} state={FROM_LOOKUP} className={styles.demoRow}>
              <span className={styles.demoMain}>
                <span className={styles.demoTop}>
                  <span className={styles.demoCode}>{demo.code}</span>
                  <StatusBadge status={demo.status} />
                </span>
                <span className={styles.demoMeta}>
                  {demo.note[locale]} · {t('lookup.postalCode', { code: demo.postalCode })}
                </span>
              </span>
              <svg className={styles.demoChevron} viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M6 3.5L10.5 8 6 12.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
