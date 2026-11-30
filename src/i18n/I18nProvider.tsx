import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { en, type MessageKey, type Messages } from './en';
import { vi } from './vi';

/**
 * Minimal, typed i18n. A library (i18next, FormatJS) would add ~15-40 kB to a page whose
 * audience is on weak mobile connections, for features we don't need: dates, times and
 * plurals already come from the platform's Intl APIs.
 */
export const LOCALES = ['en', 'vi'] as const;
export type Locale = (typeof LOCALES)[number];

const catalogs: Record<Locale, Messages> = { en, vi };
const intlLocales: Record<Locale, string> = { en: 'en-US', vi: 'vi-VN' };
const STORAGE_KEY = 'jitsu:locale';

type Params = Record<string, string | number>;

export interface I18n {
  locale: Locale;
  /** BCP 47 tag for Intl formatters, e.g. "en-US". */
  intlLocale: string;
  t(key: MessageKey, params?: Params): string;
  /** Picks `${key}_one` / `${key}_other` (…) with Intl.PluralRules and fills `{count}`. */
  plural(key: string, count: number, params?: Params): string;
  setLocale(locale: Locale): void;
}

function interpolate(template: string, params: Params = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

function isLocale(value: unknown): value is Locale {
  return (LOCALES as readonly unknown[]).includes(value);
}

export function detectLocale(): Locale {
  const fromUrl = new URLSearchParams(globalThis.location?.search ?? '').get('lang');
  if (isLocale(fromUrl)) return fromUrl;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    // storage blocked: fall through
  }
  for (const language of globalThis.navigator?.languages ?? []) {
    const base = language.toLowerCase().split('-')[0];
    if (isLocale(base)) return base;
  }
  return 'en';
}

export function createI18n(locale: Locale, setLocale: (locale: Locale) => void = () => {}): I18n {
  const messages = catalogs[locale];
  const intlLocale = intlLocales[locale];
  const rules = new Intl.PluralRules(intlLocale);
  return {
    locale,
    intlLocale,
    t: (key, params) => interpolate(messages[key] ?? en[key] ?? key, params),
    plural: (key, count, params) => {
      const exact = `${key}_${rules.select(count)}` as MessageKey;
      const other = `${key}_other` as MessageKey;
      const template = messages[exact] ?? messages[other] ?? key;
      return interpolate(template, { count, ...params });
    },
    setLocale,
  };
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocale] = useState<Locale>(() => initialLocale ?? detectLocale());

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // Only an explicit choice is remembered. A language that merely came from ?lang= (an SMS link,
  // or a widget embedded with data-lang) must not overwrite the visitor's saved preference,
  // which is shared by the page and every widget iframe on this origin.
  const choose = useCallback((next: Locale) => {
    setLocale(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage blocked: the choice lasts for this page only
    }
  }, []);

  const value = useMemo(() => createI18n(locale, choose), [locale, choose]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error('useI18n must be used inside <I18nProvider>');
  return i18n;
}
