import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { canShowDriverLocation } from '../domain/policy';
import type { LatLng, Tracking, TrackingStatus } from '../domain/tracking';
import { useTrackingApi } from './ApiContext';
import { DriverPositionStore } from './positionStore';
import { applyStatusUpdate, mergeSnapshot } from './reconcile';
import { TrackingStreamSync, type ConnectionState } from './streamSync';
import { trackingQuery } from './trackingQueries';

export type LiveConnection = ConnectionState | 'idle';

export interface LiveTracking {
  /** 'idle' when the tracking is not streamed (anything but OUT_FOR_DELIVERY). */
  connection: LiveConnection;
  positionStore: DriverPositionStore;
}

function environmentSuspension(): 'paused' | 'offline' | null {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return 'paused';
  return null;
}

/**
 * Streams live updates for a tracking while it is OUT_FOR_DELIVERY.
 *
 * - status/event updates are merged into the query cache (server state),
 * - driver positions go to a separate store (high-frequency stream state),
 * - the stream is closed while the tab is hidden or the device is offline and resynced when it
 *   comes back, which saves battery and data on phones.
 */
export function useLiveTracking(code: string, status: TrackingStatus | undefined): LiveTracking {
  const api = useTrackingApi();
  const queryClient = useQueryClient();
  const [positionStore] = useState(() => new DriverPositionStore());
  const [connection, setConnection] = useState<ConnectionState>('closed');
  const live = status === 'OUT_FOR_DELIVERY';

  useEffect(() => {
    if (!live) return;
    // A new delivery run (e.g. after a failed attempt and a reschedule) starts with no driver
    // position: never show yesterday's driver.
    positionStore.set(null);
    const options = trackingQuery(api, code);
    const current = () => queryClient.getQueryData<Tracking>(options.queryKey);

    const sync = new TrackingStreamSync({
      open: (handlers) => api.openStream(code, handlers),
      fetchSnapshot: async () => {
        // The snapshot must be requested *after* the stream opened, so it never joins a refetch
        // already in flight (window focus, poll); that one is cancelled so it cannot land later.
        // It goes to the API directly rather than through the query: a failed resync is the
        // sync's business (it reconnects with backoff) and must not flip the page into its
        // "couldn't refresh" state, while a successful one is merged into the cache as usual.
        await queryClient.cancelQueries({ queryKey: options.queryKey });
        const snapshot = await api.getTracking(code);
        return queryClient.setQueryData<Tracking>(options.queryKey, (old) =>
          mergeSnapshot(old, snapshot),
        )!;
      },
      applyStatusUpdate: (update) => {
        const before = current()?.status;
        queryClient.setQueryData<Tracking>(options.queryKey, (old) =>
          old ? applyStatusUpdate(old, update) : old,
        );
        // The stream only carries status + event. When the status moves, refetch in the
        // background so fields like the window or available dates follow.
        if (current()?.status !== before)
          void queryClient.invalidateQueries({ queryKey: options.queryKey });
      },
      applyDriverPosition: (position) => positionStore.set(position),
      isFinished: () => current()?.status !== 'OUT_FOR_DELIVERY',
      onStateChange: setConnection,
    });

    const followEnvironment = () => {
      const suspension = environmentSuspension();
      if (suspension) sync.suspend(suspension);
      else sync.resume();
    };
    sync.start(environmentSuspension());
    document.addEventListener('visibilitychange', followEnvironment);
    window.addEventListener('online', followEnvironment);
    window.addEventListener('offline', followEnvironment);
    return () => {
      document.removeEventListener('visibilitychange', followEnvironment);
      window.removeEventListener('online', followEnvironment);
      window.removeEventListener('offline', followEnvironment);
      sync.stop();
      positionStore.set(null);
    };
  }, [api, code, live, positionStore, queryClient]);

  return { connection: live ? connection : 'idle', positionStore };
}

/**
 * The driver position to draw, if any: live from the stream, else from the last snapshot, and
 * only while the package is out for delivery.
 */
export function useDriverPosition(
  positionStore: DriverPositionStore,
  tracking: Pick<Tracking, 'status' | 'driver'>,
): LatLng | null {
  const streamed = useSyncExternalStore(positionStore.subscribe, positionStore.getSnapshot);
  if (!canShowDriverLocation(tracking.status)) return null;
  return streamed ?? tracking.driver?.position ?? null;
}
