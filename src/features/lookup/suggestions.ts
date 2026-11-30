import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDebouncedValue } from '../../ui/useDebouncedValue';
import { DEMO_TRACKINGS, type DemoTracking } from './demoTrackings';

/**
 * Tracking code suggestions for the start page, from the mock's sample data.
 *
 * Privacy note: a production page must never suggest codes from a server, that would let
 * anyone enumerate other people's parcels. A real source would be the codes this device has
 * already opened. Hence the source is local and behind the demo flag; only the simulated
 * latency makes it behave like a remote lookup (loading state, cancellation).
 */
export const SUGGESTION_DEBOUNCE_MS = 250;
const MAX_SUGGESTIONS = 6;

function normalize(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, '');
}

export function matchDemoTrackings(query: string): DemoTracking[] {
  const q = normalize(query);
  if (!q) return [];
  const compactQuery = q.replace(/-/g, '');
  const words = query.trim().toLowerCase();
  return DEMO_TRACKINGS.filter(
    (demo) =>
      demo.code.replace(/-/g, '').includes(compactQuery) ||
      Object.values(demo.note).some((note) => note.toLowerCase().includes(words)),
  ).slice(0, MAX_SUGGESTIONS);
}

/** Simulates a remote lookup: 250-600 ms latency, cancellable. */
export function searchDemoTrackings(query: string, signal?: AbortSignal): Promise<DemoTracking[]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(matchDemoTrackings(query)), 250 + Math.random() * 350);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}

/**
 * Debounced suggestions for what the user is typing. TanStack Query caches per query and
 * cancels the request for a query the user has already typed past.
 */
export function useTrackingSuggestions(input: string, enabled: boolean) {
  const query = normalize(input);
  const debounced = useDebouncedValue(query, SUGGESTION_DEBOUNCE_MS);
  const result = useQuery({
    queryKey: ['demo-suggestions', debounced],
    queryFn: ({ signal }) => searchDemoTrackings(debounced, signal),
    enabled: enabled && debounced.length > 0,
    staleTime: Infinity,
    retry: false,
    placeholderData: keepPreviousData,
  });
  const active = enabled && query.length > 0;
  return {
    active,
    /** Typing (debounce pending) or fetching. */
    loading: active && (query !== debounced || result.isFetching),
    suggestions: active ? (result.data ?? []) : [],
    /** True once results for exactly what is typed are in. */
    settled: active && query === debounced && !result.isFetching && result.data !== undefined,
  };
}
