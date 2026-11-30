import { getActionPolicy } from '../../domain/policy';
import type { Tracking } from '../../domain/tracking';
import { useI18n } from '../../i18n/I18nProvider';
import { Card } from '../../ui/Card';
import { PreferencesPanel } from '../preferences/PreferencesPanel';
import { ProofOfDeliveryPanel } from '../proof-of-delivery/ProofOfDeliveryPanel';
import { ReschedulePanel } from '../reschedule/ReschedulePanel';
import styles from './SelfService.module.css';

/**
 * Lists the protected actions that are relevant now. Which ones appear, and how locked ones
 * are explained, comes entirely from the policy module.
 */
export function ManageDelivery({ tracking }: { tracking: Tracking }) {
  const { t } = useI18n();
  const policy = getActionPolicy(tracking);
  const visible = Object.values(policy).some((a) => a.state !== 'hidden');
  if (!visible) return null;

  return (
    <Card title={t('manage.title')}>
      <div className={styles.panels}>
        {policy.viewProofOfDelivery.state !== 'hidden' && (
          <ProofOfDeliveryPanel tracking={tracking} availability={policy.viewProofOfDelivery} />
        )}
        {policy.reschedule.state !== 'hidden' && (
          <ReschedulePanel tracking={tracking} availability={policy.reschedule} />
        )}
        {policy.editPreferences.state !== 'hidden' && (
          <PreferencesPanel tracking={tracking} availability={policy.editPreferences} />
        )}
      </div>
    </Card>
  );
}
