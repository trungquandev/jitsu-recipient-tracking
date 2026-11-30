import { createContext, useContext, type ReactNode } from 'react';
import type { TrackingApi } from '../api/trackingApi';

const ApiContext = createContext<TrackingApi | null>(null);

/**
 * Dependency injection for the API. The app provides the HTTP implementation; tests provide
 * fakes. Hooks reach the backend only through this, never through fetch directly.
 */
export function TrackingApiProvider({ api, children }: { api: TrackingApi; children: ReactNode }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

export function useTrackingApi(): TrackingApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error('useTrackingApi must be used inside <TrackingApiProvider>');
  return api;
}
