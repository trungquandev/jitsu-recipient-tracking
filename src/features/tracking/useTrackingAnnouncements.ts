import { useEffect, useRef } from 'react';
import type { Tracking } from '../../domain/tracking';
import { useI18n } from '../../i18n/I18nProvider';
import { useAnnounce } from '../a11y/LiveAnnouncer';

/**
 * Announces the moments a recipient waiting by the door cares about, and nothing else:
 * out for delivery, driver nearby, delivered, failed attempt. Nothing is announced for the
 * initial render, only for changes that happen while the page is open.
 */
export function useTrackingAnnouncements(tracking: Tracking, driverVisible: boolean): void {
  const announce = useAnnounce();
  const { t } = useI18n();
  const previous = useRef<{
    code: string;
    status: Tracking['status'];
    driverVisible: boolean;
  } | null>(null);

  useEffect(() => {
    const before = previous.current;
    previous.current = { code: tracking.code, status: tracking.status, driverVisible };
    if (!before || before.code !== tracking.code) return;

    if (before.status !== tracking.status) {
      if (tracking.status === 'DELIVERED') announce(t('announce.delivered'), 'assertive');
      else if (tracking.status === 'FAILED_ATTEMPT')
        announce(t('announce.failedAttempt'), 'assertive');
      else if (tracking.status === 'OUT_FOR_DELIVERY') announce(t('announce.outForDelivery'));
      return;
    }
    if (driverVisible && !before.driverVisible && tracking.driver) {
      announce(t('announce.driverNearby', { name: tracking.driver.firstName }));
    }
  }, [announce, driverVisible, t, tracking.code, tracking.driver, tracking.status]);
}
