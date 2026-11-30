import type { ReactNode } from 'react';
import { JitsuLogo } from '../features/branding/JitsuLogo';
import { HeaderActions } from '../features/header/HeaderActions';
import { useI18n } from '../i18n/I18nProvider';
import { Alert } from '../ui/Alert';
import { useOnlineStatus } from '../ui/useOnlineStatus';
import styles from './PageShell.module.css';

export function PageShell({
  brand,
  children,
  footer,
}: {
  /** Client logo; Jitsu's by default. */
  brand?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useI18n();
  const online = useOnlineStatus();
  return (
    <>
      <a href="#main" className={styles.skipLink}>
        {t('app.skipToContent')}
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.brand}>{brand ?? <JitsuLogo />}</div>
          <HeaderActions />
        </div>
      </header>
      <main id="main" tabIndex={-1} className={styles.main}>
        {!online && (
          <Alert tone="warning" live="polite" className={styles.offline}>
            {t('offline.banner')}
          </Alert>
        )}
        {children}
      </main>
      {footer && (
        <footer className={styles.footer}>
          <div className={styles.footerInner}>{footer}</div>
        </footer>
      )}
    </>
  );
}
