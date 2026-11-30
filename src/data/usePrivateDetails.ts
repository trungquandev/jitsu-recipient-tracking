import { queryOptions, useQuery } from '@tanstack/react-query';
import { isApiError } from '../api/errors';
import type { TrackingApi } from '../api/trackingApi';
import { useTrackingApi } from './ApiContext';
import { trackingKeys } from './trackingQueries';
import { useVerification } from './useVerification';
import { verificationStore } from './verificationStore';

export function privateDetailsQuery(api: TrackingApi, code: string, token: string | null) {
  return queryOptions({
    queryKey: trackingKeys.privateFor(code, token ?? ''),
    queryFn: async ({ signal }) => {
      if (!token) throw new Error('Not verified');
      try {
        return await api.getPrivateDetails(code, token, { signal });
      } catch (error) {
        // Token rejected (revoked, clock skew…): forget it; the UI falls back to "verify".
        if (isApiError(error) && error.kind === 'unauthorized') verificationStore.clear(code);
        throw error;
      }
    },
    enabled: token !== null,
    staleTime: 30_000,
    // Private data should not outlive the screen that shows it.
    gcTime: 0,
  });
}

/** Proof of delivery and preferences, only ever fetched with a valid token. */
export function usePrivateDetails(code: string) {
  const api = useTrackingApi();
  const { token } = useVerification(code);
  return { verified: token !== null, ...useQuery(privateDetailsQuery(api, code, token)) };
}
