import { useEffect } from 'react';
import { Navigate, useParams } from 'react-router';
import { isApiError } from '../../api/errors';
import { PageShell } from '../../app/PageShell';
import { useLiveTracking } from '../../data/useLiveTracking';
import { useTrackingQuery } from '../../data/useTracking';
import { parseTrackingCode } from '../../domain/trackingCode';
import { useI18n } from '../../i18n/I18nProvider';
import { Alert } from '../../ui/Alert';
import { BrandLogo } from '../branding/BrandLogo';
import { JitsuLogo } from '../branding/JitsuLogo';
import { BrandScope } from '../branding/BrandScope';
import {
  InvalidTrackingCode,
  TrackingLoadError,
  TrackingLoading,
  TrackingNotFound,
} from './PageStates';
import { VerificationProvider } from '../verification/VerificationProvider';
import { TrackingDetails } from './TrackingDetails';

export function TrackingPage() {
  const { code: raw = '' } = useParams();
  const parsed = parseTrackingCode(raw);
  if (!parsed.ok) {
    return (
      <PageShell>
        <InvalidTrackingCode value={raw} />
      </PageShell>
    );
  }
  // Canonical URL (upper case) so shared links and the cache key are always the same.
  if (parsed.code !== raw) return <Navigate replace to={`/track/${parsed.code}`} />;
  // Keyed by code: forms, live connection and position store start fresh for each tracking.
  return <TrackingScreen key={parsed.code} code={parsed.code} />;
}

function TrackingScreen({ code }: { code: string }) {
  const { t } = useI18n();
  const query = useTrackingQuery(code);
  const tracking = query.data;
  const live = useLiveTracking(code, tracking?.status);

  useEffect(() => {
    document.title = tracking ? `${code} · ${tracking.senderName}` : `${code} · Jitsu`;
  }, [code, tracking]);

  if (!tracking) {
    // No data yet: neutral (Jitsu) look, never the previous tracking's branding.
    let content;
    if (query.isError && isApiError(query.error) && query.error.kind === 'notFound') {
      content = <TrackingNotFound code={code} />;
    } else if (query.isError) {
      content = (
        <TrackingLoadError
          error={query.error}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      );
    } else {
      content = <TrackingLoading retrying={query.failureCount > 0} />;
    }
    return <PageShell>{content}</PageShell>;
  }

  return (
    <BrandScope branding={tracking.branding}>
      <PageShell
        brand={
          <BrandLogo
            branding={tracking.branding}
            senderName={tracking.senderName}
            fallback={<JitsuLogo />}
          />
        }
      >
        {query.isRefetchError && (
          <Alert tone="warning" className="stale-alert">
            {t('tracking.staleData')}
          </Alert>
        )}
        <VerificationProvider code={code}>
          <TrackingDetails tracking={tracking} live={live} />
        </VerificationProvider>
      </PageShell>
    </BrandScope>
  );
}
