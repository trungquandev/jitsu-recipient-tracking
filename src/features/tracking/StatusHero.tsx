import { useEffect, useRef } from 'react';
import type { LiveConnection } from '../../data/useLiveTracking';
import type { Tracking } from '../../domain/tracking';
import { useI18n } from '../../i18n/I18nProvider';
import { ConnectionBadge } from './ConnectionBadge';
import { StatusBadge } from './StatusBadge';
import styles from './Tracking.module.css';
import { useStatusText } from './useStatusText';

export function StatusHero({
  tracking,
  driverVisible,
  connection,
}: {
  tracking: Tracking;
  driverVisible: boolean;
  connection: LiveConnection;
}) {
  const { t } = useI18n();
  const text = useStatusText(tracking, driverVisible);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Client-side navigation does not move focus like a page load would: put it on the
  // headline so keyboard and screen reader users start from what matters.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    // The metric that matters to a recipient: when the plain-language status is on screen.
    // Lighthouse lists it under "User Timing marks"; RUM could report it too.
    performance.mark('jitsu:headline-visible', { detail: { code: tracking.code } });
  }, [tracking.code]);

  return (
    <section className={styles.hero} aria-labelledby="tracking-headline">
      {/* The same status pill as on the start page and in the widget: the band itself is the
          sender's brand colour, so the status colour has to travel with the badge. */}
      <div className={styles.heroTop}>
        <StatusBadge status={tracking.status} />
        <ConnectionBadge connection={connection} />
      </div>
      <h1 id="tracking-headline" ref={headingRef} tabIndex={-1} className={styles.heroTitle}>
        {text.title}
      </h1>
      <p className={styles.heroDetail}>{text.detail}</p>
      {text.window && (
        <p className={styles.heroWindow}>
          <span className={styles.heroWindowLabel}>{t('detail.window')}</span>
          <span className={styles.heroWindowValue}>{text.window}</span>
        </p>
      )}
    </section>
  );
}
