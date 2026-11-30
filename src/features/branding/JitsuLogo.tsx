import { Link } from 'react-router';
import { useI18n } from '../../i18n/I18nProvider';
import { JitsuWordmark } from './JitsuWordmark';

/** Jitsu logo linking to the start page (full page only). */
export function JitsuLogo() {
  const { t } = useI18n();
  return (
    <Link
      to="/"
      aria-label={t('app.homeLink')}
      style={{ display: 'inline-flex', color: 'var(--text)' }}
    >
      <JitsuWordmark />
    </Link>
  );
}
