import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { themeFromBranding, themeToCssVars } from '../../domain/branding';
import type { Branding } from '../../domain/tracking';

/**
 * Applies a tracking's branding as CSS variables on a wrapper element. Scoped to this subtree
 * (never written to :root or <html>), so it disappears with the component: navigating to
 * another tracking, or showing its loading state, cannot inherit the previous client's colours.
 */
export function BrandScope({
  branding,
  children,
  className,
}: {
  branding: Branding | null;
  children: ReactNode;
  className?: string;
}) {
  const style = useMemo(() => themeToCssVars(themeFromBranding(branding)), [branding]);
  return (
    <div
      className={['brand-scope', className].filter(Boolean).join(' ')}
      style={style as CSSProperties}
    >
      {children}
    </div>
  );
}
