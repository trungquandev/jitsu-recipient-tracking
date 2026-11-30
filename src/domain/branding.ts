/**
 * Turns client branding (external, untrusted data) into a safe, readable theme.
 *
 * - Only plain hex colours are accepted. Anything else (named colours, `url(...)`, injected
 *   declarations) falls back to Jitsu's colour, so branding can never inject CSS.
 * - Text on the brand colour is black or white, whichever has the higher WCAG contrast. For
 *   mid-tones where neither reaches 4.5:1, the fill itself is nudged darker/lighter.
 * - When the brand colour is used *as* text or a thin accent on the page (links, the
 *   progress bar), it is darkened (light theme) or lightened (dark theme) until it reaches
 *   4.5:1 against that theme's surface, so a pale yellow or a navy brand stays readable in both.
 */
import type { Branding } from './tracking';

export interface Theme {
  /** Brand fill colour (buttons, header band). */
  brand: string;
  /** Text/icon colour on top of `brand`. */
  onBrand: string;
  /** Brand colour adjusted to be readable as text on the light surface. */
  brandInk: string;
  /** Same, for the dark theme's surface. */
  brandInkDark: string;
  /** Subtle brand tint for selected/hover backgrounds, light theme. */
  brandTint: string;
  /** Same, dark theme. */
  brandTintDark: string;
  logoUrl: string | null;
  senderName: string | null;
  isCustom: boolean;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

export const JITSU_BRAND_COLOR = '#0B5D3B';
const SURFACE = '#FFFFFF';
/**
 * Brand ink must be readable on every background it can sit on, so it is checked against the
 * least favourable one of each theme (styles/global.css): --page (#f3f4f6) in light, the lighter
 * --surface-raised (#1b2330) in dark. Darker/lighter backgrounds then only add contrast.
 */
export const LIGHT_INK_BACKGROUND = '#F3F4F6';
export const DARK_INK_BACKGROUND = '#1B2330';
/** --surface in the dark theme, used for the dark tint. */
const DARK_SURFACE = '#151B24';
const DARK_TEXT = '#111827';
const LIGHT_TEXT = '#FFFFFF';
/** WCAG AA for normal text. */
export const MIN_TEXT_CONTRAST = 4.5;

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function parseHexColor(value: unknown): Rgb | null {
  if (typeof value !== 'string') return null;
  const match = HEX.exec(value.trim());
  if (!match) return null;
  let hex = match[1]!;
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join('');
  const n = Number.parseInt(hex, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function toHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** WCAG 2.x relative luminance. */
export function relativeLuminance({ r, g, b }: Rgb): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(parseHexColor(a)!);
  const lb = relativeLuminance(parseHexColor(b)!);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Black-ish or white text, whichever reads better on `background`. */
export function readableTextOn(background: string): string {
  return contrastRatio(background, DARK_TEXT) >= contrastRatio(background, LIGHT_TEXT)
    ? DARK_TEXT
    : LIGHT_TEXT;
}

function mix(a: Rgb, b: Rgb, amount: number): Rgb {
  return {
    r: a.r + (b.r - a.r) * amount,
    g: a.g + (b.g - a.g) * amount,
    b: a.b + (b.b - a.b) * amount,
  };
}

/**
 * Shifts `color` towards black (or white, on dark backgrounds) in small steps until it reaches
 * `minRatio` against `background`. Keeps the hue recognisable while guaranteeing legibility.
 */
export function ensureContrast(color: string, background: string, minRatio: number): string {
  const base = parseHexColor(color)!;
  if (contrastRatio(color, background) >= minRatio) return toHex(base);
  const towards =
    relativeLuminance(parseHexColor(background)!) > 0.5
      ? { r: 0, g: 0, b: 0 }
      : { r: 255, g: 255, b: 255 };
  for (let step = 1; step <= 20; step++) {
    const candidate = toHex(mix(base, towards, step / 20));
    if (contrastRatio(candidate, background) >= minRatio) return candidate;
  }
  return toHex(towards);
}

/** --text-muted of each theme (styles/global.css): the faintest text that sits on a tint. */
const LIGHT_MUTED_TEXT = '#4B5563';
const DARK_MUTED_TEXT = '#9CA3AF';

/**
 * A subtle brand-coloured background (e.g. the selected reschedule day). Starts at `amount`
 * towards the surface and moves further until the theme's muted text keeps 4.5:1 on it, so a
 * pale or white brand cannot make the text on it unreadable.
 */
function readableTint(brand: string, surface: string, amount: number, text: string): string {
  const from = parseHexColor(brand)!;
  const to = parseHexColor(surface)!;
  for (let step = amount; step < 1; step += 0.02) {
    const tint = toHex(mix(from, to, step));
    if (contrastRatio(text, tint) >= MIN_TEXT_CONTRAST) return tint;
  }
  return toHex(to);
}

export function sanitizeLogoUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  try {
    const url = new URL(value, globalThis.location?.origin ?? 'http://localhost');
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

export function themeFromBranding(branding: Branding | null, senderName?: string): Theme {
  const parsed = branding ? parseHexColor(branding.primaryColor) : null;
  const requested = parsed ? toHex(parsed) : JITSU_BRAND_COLOR;
  const onBrand = readableTextOn(requested);
  // Mid-tones (e.g. #777) reach 4.5:1 with neither black nor white text; nudge the fill.
  const brand = ensureContrast(requested, onBrand, MIN_TEXT_CONTRAST);
  return {
    brand,
    onBrand,
    brandInk: ensureContrast(brand, LIGHT_INK_BACKGROUND, MIN_TEXT_CONTRAST),
    brandInkDark: ensureContrast(brand, DARK_INK_BACKGROUND, MIN_TEXT_CONTRAST),
    brandTint: readableTint(brand, SURFACE, 0.9, LIGHT_MUTED_TEXT),
    brandTintDark: readableTint(brand, DARK_SURFACE, 0.8, DARK_MUTED_TEXT),
    logoUrl: branding ? sanitizeLogoUrl(branding.logoUrl) : null,
    senderName: branding ? (senderName ?? null) : null,
    isCustom: branding !== null,
  };
}

export const DEFAULT_THEME: Theme = themeFromBranding(null);

/**
 * CSS custom properties for a theme, applied on a wrapping element (never on :root). Both the
 * light and dark variants are set; the `.brand-scope` rule picks the one for the active theme.
 */
export function themeToCssVars(theme: Theme): Record<string, string> {
  return {
    '--brand': theme.brand,
    '--on-brand': theme.onBrand,
    '--brand-ink-light': theme.brandInk,
    '--brand-ink-dark': theme.brandInkDark,
    '--brand-tint-light': theme.brandTint,
    '--brand-tint-dark': theme.brandTintDark,
  };
}
