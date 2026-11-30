import type { MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { cameFromLookup } from '../../app/navigation';
import { useI18n } from '../../i18n/I18nProvider';
import styles from './Tracking.module.css';

export function BackLink() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    // Let modified clicks (new tab/window) follow the plain href.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    if (cameFromLookup(location.state)) {
      event.preventDefault();
      navigate(-1);
    }
  }

  return (
    <Link to="/" className={styles.back} onClick={onClick}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M10 3.5L5.5 8l4.5 4.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {t('nav.back')}
    </Link>
  );
}
