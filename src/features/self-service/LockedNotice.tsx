import type { LockReason, ProtectedAction } from '../../domain/policy';
import { useI18n } from '../../i18n/I18nProvider';
import { lockMessageKey } from './lockMessage';
import styles from './SelfService.module.css';

export function LockedNotice({
  action,
  reason,
  sender,
}: {
  action: ProtectedAction;
  reason: LockReason | null;
  sender: string;
}) {
  const { t } = useI18n();
  return (
    <p className={styles.locked}>
      <svg
        className={styles.lockIcon}
        width="16"
        height="16"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <path fill="currentColor" d="M4 7V5a4 4 0 1 1 8 0v2h1v8H3V7h1zm2 0h4V5a2 2 0 1 0-4 0v2z" />
      </svg>
      <span>{t(lockMessageKey(action, reason), { sender })}</span>
    </p>
  );
}
