import { describe, expect, it } from 'vitest';
import globalCss from '../styles/global.css?raw';
import {
  contrastRatio,
  DARK_ACCENT_CONTRAST,
  DARK_INK_BACKGROUND,
  darkAccent,
  LIGHT_INK_BACKGROUND,
  DEFAULT_THEME,
  JITSU_BRAND_COLOR,
  MIN_TEXT_CONTRAST,
  parseHexColor,
  themeFromBranding,
  themeToCssVars,
} from './branding';

const brand = (primaryColor: string, logoUrl = 'https://cdn.example/logo.svg') => ({
  primaryColor,
  logoUrl,
});

describe('parseHexColor', () => {
  it.each(['#fff', '#FFFFFF', ' #0b1f3a '])('accepts %j', (value) => {
    expect(parseHexColor(value)).not.toBeNull();
  });

  it.each([
    'red',
    'rgb(0,0,0)',
    '#ggg',
    '#12345',
    'red; background: url(https://evil.example/x)',
    'var(--x)',
    '',
    null,
    42,
  ])('rejects %j', (value) => {
    expect(parseHexColor(value)).toBeNull();
  });
});

describe('themeFromBranding', () => {
  it('uses the Jitsu look without branding', () => {
    expect(themeFromBranding(null)).toEqual(DEFAULT_THEME);
    expect(DEFAULT_THEME.brand).toBe(JITSU_BRAND_COLOR);
    expect(DEFAULT_THEME.isCustom).toBe(false);
  });

  it('falls back to the Jitsu colour for malformed or hostile values', () => {
    const theme = themeFromBranding(brand('red; background: url(https://evil.example/x)'));
    expect(theme.brand).toBe(JITSU_BRAND_COLOR);
    expect(theme.isCustom).toBe(true);
  });

  it.each([
    ['very light', '#FFE14D'],
    ['white', '#FFFFFF'],
    ['very dark', '#0B1F3A'],
    ['black', '#000000'],
    ['mid tone', '#E4572E'],
    ['mid grey', '#777777'],
  ])('keeps text readable on a %s brand colour (%s)', (_label, color) => {
    const theme = themeFromBranding(brand(color));
    expect(contrastRatio(theme.brand, theme.onBrand)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    for (const background of ['#FFFFFF', LIGHT_INK_BACKGROUND]) {
      expect(contrastRatio(theme.brandInk, background)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    }
    // Muted text keeps 4.5:1 on the tint of each theme (e.g. the selected reschedule day).
    expect(contrastRatio('#4B5563', theme.brandTint)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    expect(contrastRatio('#9CA3AF', theme.brandTintDark)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    for (const background of ['#0B0F15', '#151B24', DARK_INK_BACKGROUND]) {
      expect(contrastRatio(theme.brandInkDark, background)).toBeGreaterThanOrEqual(
        MIN_TEXT_CONTRAST,
      );
    }
  });

  it.each(['#0B5D3B', '#0B1F3A', '#E4572E', '#777777', '#000000'])(
    'gives %s a bright dark-theme tone that dark text can sit on (primary buttons)',
    (color) => {
      const theme = themeFromBranding(brand(color));
      expect(contrastRatio(theme.brandInkDark, DARK_INK_BACKGROUND)).toBeGreaterThanOrEqual(
        DARK_ACCENT_CONTRAST,
      );
      // .primary in the dark theme: --page text on the bright tone.
      expect(contrastRatio(theme.brandInkDark, '#0B0F15')).toBeGreaterThanOrEqual(
        MIN_TEXT_CONTRAST,
      );
    },
  );

  it('keeps the hue when brightening for the dark theme (no washed-out grey-green)', () => {
    const accent = parseHexColor(darkAccent(JITSU_BRAND_COLOR))!;
    // Still clearly green: the green channel leads by a wide margin.
    expect(accent.g - Math.max(accent.r, accent.b)).toBeGreaterThan(50);
    // Already-bright brands are left alone.
    expect(darkAccent('#FFE14D')).toBe('#FFE14D');
  });

  it('matches the Jitsu defaults declared in global.css (used outside a BrandScope)', () => {
    const rootBlock = /:root\s*\{([\s\S]*?)\n\}/.exec(globalCss)![1]!;
    for (const [name, value] of Object.entries(themeToCssVars(DEFAULT_THEME))) {
      const declared = new RegExp(`\\s${name}:\\s*([^;]+);`).exec(rootBlock)?.[1];
      expect(declared?.toUpperCase(), name).toBe(value.toUpperCase());
    }
  });

  it('picks dark text on light colours and light text on dark ones', () => {
    expect(themeFromBranding(brand('#FFE14D')).onBrand).toBe('#111827');
    expect(themeFromBranding(brand('#0B1F3A')).onBrand).toBe('#FFFFFF');
  });

  it('only accepts http(s) logo URLs', () => {
    expect(themeFromBranding(brand('#000', 'javascript:alert(1)')).logoUrl).toBeNull();
    expect(themeFromBranding(brand('#000', '/api/assets/logos/a.svg')).logoUrl).toMatch(
      /^http:\/\/localhost(:\d+)?\/api\/assets\/logos\/a\.svg$/,
    );
  });
});
