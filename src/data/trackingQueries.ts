import { queryOptions, replaceEqualDeep } from '@tanstack/react-query';
import type { TrackingApi } from '../api/trackingApi';
import { appConfig } from '../config';
import type { Tracking } from '../domain/tracking';
import { mergeSnapshot } from './reconcile';

export const trackingKeys = {
  /** Public data, shared by everyone holding the code. */
  detail: (code: string) => ['tracking', code] as const,
  /**
   * Verified-only data. A separate root so it can be dropped without touching public data, and
   * keyed by token so data obtained with one token can never be shown under another (or none).
   */
  private: (code: string) => ['tracking-private', code] as const,
  privateFor: (code: string, token: string) => ['tracking-private', code, token] as const,
};

/**
 * One definition used by `useQuery`, by the stream resync and by the 409 handler, so every
 * snapshot goes through the same merge rule regardless of who fetched it.
 */
export function trackingQuery(api: TrackingApi, code: string) {
  return queryOptions({
    queryKey: trackingKeys.detail(code),
    queryFn: ({ signal }) => api.getTracking(code, { signal }),
    structuralSharing: (previous: unknown, next: unknown) =>
      replaceEqualDeep(previous, mergeSnapshot(previous as Tracking | undefined, next as Tracking)),
    // OUT_FOR_DELIVERY is covered by the stream and DELIVERED is final. Other statuses can still
    // change (e.g. AT_WAREHOUSE → OUT_FOR_DELIVERY), so they are polled cheaply; polling pauses
    // in background tabs.
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && status !== 'OUT_FOR_DELIVERY' && status !== 'DELIVERED'
        ? appConfig.pollIntervalMs
        : false;
    },
  });
}
