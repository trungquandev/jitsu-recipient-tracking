import { Link } from 'react-router';
import { useI18n } from '../../i18n/I18nProvider';

export function JitsuLogo() {
  const { t } = useI18n();
  return (
    <Link
      to="/"
      aria-label={t('app.homeLink')}
      style={{ display: 'inline-flex', color: 'var(--text)' }}
    >
      <svg width="78" height="24" viewBox="0 0 78 24" aria-hidden="true">
        <text
          x="0"
          y="19"
          fontFamily="system-ui, sans-serif"
          fontSize="21"
          fontWeight="800"
          fill="currentColor"
        >
          Jitsu
        </text>
        <path
          d="M62 6l6 6-6 6"
          fill="none"
          stroke="#2fbf71"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </Link>
  );
}
