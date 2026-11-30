import { QueryClient } from '@tanstack/react-query';
import { readRetryDelay, shouldRetryRead } from './retry';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Reads: retry transient failures (503, network, timeout) with backoff; never 404/401.
        retry: shouldRetryRead,
        retryDelay: readRetryDelay,
        staleTime: 10_000,
        // Recipients come back to the tab after a while: show fresh data when they do.
        refetchOnWindowFocus: true,
      },
      mutations: {
        // Writes are never retried automatically (POST /reschedule is not idempotent).
        retry: false,
      },
    },
  });
}
