import { useState, type ReactNode } from 'react';
import { sanitizeLogoUrl } from '../../domain/branding';
import type { Branding } from '../../domain/tracking';
import { JitsuWordmark } from './JitsuWordmark';

/** Client logo, falling back to the sender's name if the image fails, or Jitsu's logo. */
export function BrandLogo({
  branding,
  senderName,
  fallback,
}: {
  branding: Branding | null;
  senderName: string;
  /** What to show without branding; Jitsu's wordmark by default. */
  fallback?: ReactNode;
}) {
  const logoUrl = branding ? sanitizeLogoUrl(branding.logoUrl) : null;
  // Keyed by URL so a failed logo for one client does not hide the next client's logo.
  if (branding) return <ClientLogo key={logoUrl ?? 'none'} url={logoUrl} name={senderName} />;
  return (
    fallback ?? (
      <span role="img" aria-label="Jitsu" style={{ display: 'inline-flex', color: 'var(--text)' }}>
        <JitsuWordmark />
      </span>
    )
  );
}

function ClientLogo({ url, name }: { url: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return (
      <span
        style={{
          display: 'block',
          maxWidth: '100%',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontWeight: 800,
          fontSize: '1.125rem',
          color: 'var(--brand-ink)',
        }}
      >
        {name}
      </span>
    );
  }
  return (
    <img
      src={url}
      alt={name}
      height={32}
      style={{ height: 32, width: 'auto' }}
      onError={() => setFailed(true)}
    />
  );
}
