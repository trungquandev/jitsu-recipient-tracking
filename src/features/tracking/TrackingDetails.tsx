import { useDriverPosition, type LiveTracking } from '../../data/useLiveTracking';
import { Card } from '../../ui/Card';
import { MapSection } from '../map/MapSection';
import { ManageDelivery } from '../self-service/ManageDelivery';
import type { Tracking } from '../../domain/tracking';
import { ProgressSteps } from './ProgressSteps';
import { StatusHero } from './StatusHero';
import { Timeline } from './Timeline';
import styles from './Tracking.module.css';
import { TrackingFacts } from './TrackingFacts';
import { useTrackingAnnouncements } from './useTrackingAnnouncements';

export function TrackingDetails({ tracking, live }: { tracking: Tracking; live: LiveTracking }) {
  const driverPosition = useDriverPosition(live.positionStore, tracking);
  const driverVisible = driverPosition !== null;
  useTrackingAnnouncements(tracking, driverVisible);

  return (
    <div className={styles.layout}>
      <div className={styles.column}>
        <StatusHero
          tracking={tracking}
          driverVisible={driverVisible}
          connection={live.connection}
        />
        <Card>
          <ProgressSteps status={tracking.status} />
        </Card>
        <MapSection tracking={tracking} driverPosition={driverPosition} />
      </div>
      <div className={styles.column}>
        <ManageDelivery tracking={tracking} />
        <Timeline events={tracking.events} />
        <TrackingFacts tracking={tracking} />
      </div>
    </div>
  );
}
