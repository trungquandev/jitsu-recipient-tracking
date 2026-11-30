/**
 * Loads the Leaflet map chunk once, retrying a few times: on a flaky mobile network a failed
 * chunk download should not cost the recipient the map. (Preloading it during the tracking
 * request was tried and measured: no visible gain, the OSM tiles dominate. Not kept.)
 */
import type TrackingMap from './TrackingMap';

type TrackingMapModule = { default: typeof TrackingMap };
let pending: Promise<TrackingMapModule> | null = null;

export function loadTrackingMap(): Promise<TrackingMapModule> {
  pending ??= retry(() => import('./TrackingMap'), 3).catch((error: unknown) => {
    pending = null; // allow a later attempt
    throw error;
  });
  return pending;
}

function retry<T>(load: () => Promise<T>, attempts: number): Promise<T> {
  return load().catch((error: unknown) => {
    if (attempts <= 1) throw error;
    return new Promise<T>((resolve) => setTimeout(resolve, 1000)).then(() =>
      retry(load, attempts - 1),
    );
  });
}
