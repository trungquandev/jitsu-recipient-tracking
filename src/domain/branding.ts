/**
 * Turns client branding (external, untrusted data) into a safe, readable theme.
 *
 * - Only plain hex colours are accepted. Anything else (named colours, `url(...)`, injected
 *   declarations) falls back to Jitsu's colour, so branding can never inject CSS.
 * - Text on the brand colour is black or white, whichever has the higher WCAG contrast. For
 *   mid-tones where neither reaches 4.5:1, the fill itself is nudged darker/lighter.
 * - When the brand colour is used *as* text or a thin accent on the page (links, the
 *   progress bar), it is darkened until it reaches 4.5:1 against the light theme's page, so a
 *   pale yellow brand stays readable.
 * - The dark theme uses a bright tone of the same hue for accents and primary buttons (like the
 *   400 shades of common palettes): lightened in HSL so the hue and saturation survive, up to
 *   8:1 against the dark surface. Mixing with white instead turns every brand into a dull pastel.
 */
import type { Branding } from './tracking';

export interface Theme {
  /** Brand fill colour (buttons, header band). */
  brand: string;
  /** Text/icon colour on top of `brand`. */
  onBrand: string;
  /** Brand colour adjusted to be readable as text on the light surface. */
  brandInk: string;
  /** Bright tone of the brand for the dark theme: text, accents and primary buttons. */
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
/** Dark theme accents aim higher than AA so they read as bright, not merely legible. */
export const DARK_ACCENT_CONTRAST = 8;
/** Caps saturation of the dark accent: a fully saturated light tone glares on a dark page. */
const MAX_DARK_ACCENT_SATURATION = 0.65;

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

interface Hsl {
  /** 0–360 */
  h: number;
  /** 0–1 */
  s: number;
  /** 0–1 */
  l: number;
}

function toHsl({ r, g, b }: Rgb): Hsl {
  const [red, green, blue] = [r / 255, g / 255, b / 255];
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const sector =
    max === red
      ? ((green - blue) / d + 6) % 6
      : max === green
        ? (blue - red) / d + 2
        : (red - green) / d + 4;
  return { h: sector * 60, s, l };
}

function fromHsl({ h, s, l }: Hsl): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

/**
 * The brand's bright tone for the dark theme: same hue, saturation capped, lightness raised
 * until it reaches DARK_ACCENT_CONTRAST against the dark theme's lightest background. A brand
 * that is already that bright (e.g. pale yellow) is kept as it is.
 */
export function darkAccent(brand: string): string {
  const base = parseHexColor(brand)!;
  if (contrastRatio(brand, DARK_INK_BACKGROUND) >= DARK_ACCENT_CONTRAST) return toHex(base);
  const { h, s, l } = toHsl(base);
  const saturation = Math.min(s, MAX_DARK_ACCENT_SATURATION);
  for (let lightness = l; lightness < 1; lightness += 0.01) {
    const candidate = toHex(fromHsl({ h, s: saturation, l: lightness }));
    if (contrastRatio(candidate, DARK_INK_BACKGROUND) >= DARK_ACCENT_CONTRAST) return candidate;
  }
  return toHex({ r: 255, g: 255, b: 255 });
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
  const accent = darkAccent(brand);
  return {
    brand,
    onBrand,
    brandInk: ensureContrast(brand, LIGHT_INK_BACKGROUND, MIN_TEXT_CONTRAST),
    brandInkDark: accent,
    brandTint: readableTint(brand, SURFACE, 0.9, LIGHT_MUTED_TEXT),
    // Tinted from the bright tone, so the selected state keeps the brand's colour in the dark.
    brandTintDark: readableTint(accent, DARK_SURFACE, 0.8, DARK_MUTED_TEXT),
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
