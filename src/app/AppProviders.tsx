import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { createTrackingApi, type TrackingApi } from '../api/trackingApi';
import { appConfig } from '../config';
import { TrackingApiProvider } from '../data/ApiContext';
import { createQueryClient } from '../data/queryClient';
import { LiveAnnouncerProvider } from '../features/a11y/LiveAnnouncer';
import { I18nProvider, type Locale } from '../i18n/I18nProvider';

/**
 * Everything the tracking UI needs, shared by the full page and the embeddable widget so the
 * widget runs the exact same data layer.
 */
export function AppProviders({
  children,
  api,
  queryClient,
  locale,
}: {
  children: ReactNode;
  api?: TrackingApi;
  queryClient?: QueryClient;
  locale?: Locale;
}) {
  const [client] = useState(() => queryClient ?? createQueryClient());
  const [trackingApi] = useState(
    () =>
      api ??
      createTrackingApi({ baseUrl: appConfig.apiBaseUrl, timeoutMs: appConfig.requestTimeoutMs }),
  );
  return (
    <QueryClientProvider client={client}>
      <TrackingApiProvider api={trackingApi}>
        <I18nProvider initialLocale={locale}>
          <LiveAnnouncerProvider>{children}</LiveAnnouncerProvider>
        </I18nProvider>
      </TrackingApiProvider>
    </QueryClientProvider>
  );
}
