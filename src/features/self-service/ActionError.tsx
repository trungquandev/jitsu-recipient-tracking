import type { ProtectedOutcome } from '../verification/protectedAction';
import { useI18n } from '../../i18n/I18nProvider';
import { Alert } from '../../ui/Alert';
import { lockMessageKey } from './lockMessage';
import type { ProtectedAction } from '../../domain/policy';

/** Shared rendering of the non-success outcomes of the protected flow. */
export function ActionOutcomeMessage({
  outcome,
  action,
  sender,
}: {
  outcome: ProtectedOutcome<unknown> | undefined;
  action: ProtectedAction;
  sender: string;
}) {
  const { t } = useI18n();
  if (!outcome) return null;
  switch (outcome.status) {
    case 'locked':
      return (
        <Alert tone="warning" live="assertive">
          {outcome.changed && `${t('lock.changedMeanwhile')} `}
          {t(lockMessageKey(action, outcome.reason), { sender })}
        </Alert>
      );
    case 'failed':
      return (
        <Alert tone="error" live="assertive">
          {outcome.error.kind === 'network' ||
          outcome.error.kind === 'timeout' ||
          outcome.error.kind === 'server'
            ? t('action.error.network')
            : t('action.error.generic')}
        </Alert>
      );
    default:
      return null;
  }
}
