import { useEffect } from 'react';
import { parseTrackingCode } from '../domain/trackingCode';
import { TrackingWidget } from './TrackingWidget';
import styles from './Widget.module.css';

/** Tells the host page our height, so the iframe never shows a scrollbar or a gap. */
function useReportHeight(code: string) {
  useEffect(() => {
    if (window.parent === window) return;
    let last = 0;
    const report = () => {
      const height = Math.ceil(document.documentElement.getBoundingClientRect().height);
      if (height === last) return;
      last = height;
      // Only a height is sent, nothing private, so any host origin may receive it.
      window.parent.postMessage({ type: 'jitsu-tracking:resize', code, height }, '*');
    };
    const observer = new ResizeObserver(report);
    observer.observe(document.documentElement);
    report();
    return () => observer.disconnect();
  }, [code]);
}

export function EmbedApp({ search }: { search: string }) {
  const params = new URLSearchParams(search);
  const parsed = parseTrackingCode(params.get('code') ?? '');
  const code = parsed.ok ? parsed.code : '';
  useReportHeight(code);
  if (!parsed.ok) return <p style={{ padding: 16 }}>Invalid tracking code.</p>;

  const lang = params.get('lang');
  const fullPage = new URL(`/track/${code}`, window.location.origin);
  if (lang) fullPage.searchParams.set('lang', lang);
  return (
    <main className={styles.root}>
      <TrackingWidget code={code} fullPageUrl={fullPage.href} />
    </main>
  );
}
