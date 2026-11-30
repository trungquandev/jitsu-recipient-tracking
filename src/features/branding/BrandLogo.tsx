import { useState } from 'react';
import { sanitizeLogoUrl } from '../../domain/branding';
import type { Branding } from '../../domain/tracking';
import { JitsuLogo } from './JitsuLogo';

/** Client logo, falling back to the sender's name if the image fails, or Jitsu's logo. */
export function BrandLogo({
  branding,
  senderName,
}: {
  branding: Branding | null;
  senderName: string;
}) {
  const logoUrl = branding ? sanitizeLogoUrl(branding.logoUrl) : null;
  // Keyed by URL so a failed logo for one client does not hide the next client's logo.
  return branding ? (
    <ClientLogo key={logoUrl ?? 'none'} url={logoUrl} name={senderName} />
  ) : (
    <JitsuLogo />
  );
}

function ClientLogo({ url, name }: { url: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return (
      <span style={{ fontWeight: 800, fontSize: '1.125rem', color: 'var(--brand-ink)' }}>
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
