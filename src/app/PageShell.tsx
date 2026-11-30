import type { ReactNode } from 'react';
import { LanguageSwitcher } from '../features/branding/LanguageSwitcher';
import { JitsuLogo } from '../features/branding/JitsuLogo';
import { useI18n } from '../i18n/I18nProvider';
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
  return (
    <>
      <a href="#main" className={styles.skipLink}>
        {t('app.skipToContent')}
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          {brand ?? <JitsuLogo />}
          <LanguageSwitcher />
        </div>
      </header>
      <main id="main" tabIndex={-1} className={styles.main}>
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
