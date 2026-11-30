import { Component, lazy, Suspense, type ReactNode } from 'react';
import type { LatLng, Tracking } from '../../domain/tracking';
import { useI18n } from '../../i18n/I18nProvider';
import { Card } from '../../ui/Card';
import { Skeleton } from '../../ui/Skeleton';
import { distanceMeters, formatDistance } from './geometry';
import { loadTrackingMap } from './loadTrackingMap';
import styles from './Map.module.css';

/**
 * Leaflet (~45 kB gzip with its CSS) is not in the main bundle: measured on a throttled phone,
 * shipping it eagerly delayed the headline by ~270 ms (see README, Performance).
 */
const TrackingMap = lazy(loadTrackingMap);

class MapErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function MapSection({
  tracking,
  driverPosition,
}: {
  tracking: Tracking;
  driverPosition: LatLng | null;
}) {
  const { t, intlLocale } = useI18n();
  const driverName = tracking.driver?.firstName ?? '';

  let caption: string | null = null;
  if (tracking.status === 'OUT_FOR_DELIVERY') {
    if (driverPosition) {
      caption = t('map.driverDistance', {
        name: driverName,
        distance: formatDistance(distanceMeters(driverPosition, tracking.destination), intlLocale),
      });
    } else {
      caption = driverName
        ? t('map.driverHidden', { name: driverName })
        : t('map.driverHiddenAnonymous');
    }
  } else if (tracking.status === 'LABEL_CREATED' || tracking.status === 'AT_WAREHOUSE') {
    caption = t('map.notOutForDelivery');
  }

  return (
    <Card title={t('map.title')}>
      <figure>
        <div className={styles.frame}>
          <MapErrorBoundary fallback={<p className={styles.fallback}>{t('map.unavailable')}</p>}>
            <Suspense fallback={<Skeleton height={300} />}>
              <TrackingMap
                destination={tracking.destination}
                driver={driverPosition}
                driverName={driverName}
              />
            </Suspense>
          </MapErrorBoundary>
        </div>
        <figcaption className={styles.caption}>
          <span className="visually-hidden">{t('map.description')} </span>
          {caption}
        </figcaption>
      </figure>
      <p className={styles.attribution}>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          {t('map.attribution')}
        </a>
      </p>
    </Card>
  );
}
