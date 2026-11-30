import { useQuery } from '@tanstack/react-query';
import { useTrackingApi } from './ApiContext';
import { trackingQuery } from './trackingQueries';

/**
 * Public tracking data for one code. No placeholder/previous data on purpose: when the code
 * changes the page goes back to a neutral loading state, so the previous tracking's branding
 * can never be shown for the next one.
 */
export function useTrackingQuery(code: string) {
  const api = useTrackingApi();
  return useQuery(trackingQuery(api, code));
}
