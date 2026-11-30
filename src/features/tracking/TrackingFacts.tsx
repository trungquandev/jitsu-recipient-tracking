import type { Tracking } from '../../domain/tracking';
import { useI18n } from '../../i18n/I18nProvider';
import { Card } from '../../ui/Card';
import styles from './Tracking.module.css';

export function TrackingFacts({ tracking }: { tracking: Tracking }) {
  const { t } = useI18n();
  return (
    <Card>
      <dl className={styles.facts}>
        <div>
          <dt>{t('footer.trackingCode')}</dt>
          <dd>{tracking.code}</dd>
        </div>
        <div>
          <dt>{t('footer.deliveringTo', { name: tracking.recipientFirstName })}</dt>
          <dd>{tracking.addressMasked}</dd>
        </div>
        <div>
          <dt>{t('footer.shippedBy', { sender: '' }).trim()}</dt>
          <dd>{tracking.senderName}</dd>
        </div>
      </dl>
    </Card>
  );
}
