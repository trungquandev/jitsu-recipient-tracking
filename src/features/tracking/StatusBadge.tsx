import type { CSSProperties } from 'react';
import type { TrackingStatus } from '../../domain/tracking';
import { useI18n } from '../../i18n/I18nProvider';
import styles from './StatusBadge.module.css';

/** Coloured status pill. Colours come from theme tokens (--status-<STATUS>-bg/fg), 4.5:1 in
 * both themes; the text carries the meaning, colour only helps scanning. */
export function StatusBadge({ status }: { status: TrackingStatus }) {
  const { t } = useI18n();
  const style = {
    '--badge-bg': `var(--status-${status}-bg)`,
    '--badge-fg': `var(--status-${status}-fg)`,
  } as CSSProperties;
  return (
    <span className={styles.badge} style={style}>
      <span className={styles.dot} aria-hidden="true" />
      {t(`status.${status}`)}
    </span>
  );
}
