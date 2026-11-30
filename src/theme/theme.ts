/**
 * Light/dark theme. The default follows the operating system; the toggle only stores an explicit
 * choice when it differs from the system, so toggling back to the system's theme returns to
 * "follow the system" (including later OS changes, e.g. automatic dark mode at night).
 *
 * The inline script in index.html applies the same logic before first paint, so there is no
 * flash of the wrong theme. Keep STORAGE_KEY and the attribute in sync with it.
 */
export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'jitsu:theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

export interface ThemeEnvironment {
  getStored(): string | null;
  setStored(value: Theme | null): void;
  systemPrefersDark(): boolean;
}

/** Set only when storage refused the write: the choice then lives for this page only. */
let unsavedChoice: Theme | null | undefined;

export const browserThemeEnvironment: ThemeEnvironment = {
  getStored: () => {
    if (unsavedChoice !== undefined) return unsavedChoice;
    try {
      return localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      return null;
    }
  },
  setStored: (value) => {
    try {
      if (value) localStorage.setItem(THEME_STORAGE_KEY, value);
      else localStorage.removeItem(THEME_STORAGE_KEY);
      unsavedChoice = undefined;
    } catch {
      unsavedChoice = value; // storage blocked (privacy settings): remember in memory
    }
  },
  systemPrefersDark: () => globalThis.matchMedia?.(DARK_QUERY).matches ?? false,
};

export function resolveTheme(env: ThemeEnvironment): Theme {
  const stored = env.getStored();
  if (stored === 'light' || stored === 'dark') return stored;
  return env.systemPrefersDark() ? 'dark' : 'light';
}

/** Flips the theme; returns the new one. Stores it only if it differs from the system's. */
export function toggleTheme(env: ThemeEnvironment): Theme {
  const next: Theme = resolveTheme(env) === 'dark' ? 'light' : 'dark';
  const system: Theme = env.systemPrefersDark() ? 'dark' : 'light';
  env.setStored(next === system ? null : next);
  return next;
}

/** Browser UI colour (mobile address bar), matching the header of each theme. */
export const THEME_COLORS: Record<Theme, string> = { light: '#ffffff', dark: '#151b24' };

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
}

export function subscribeToSystemTheme(onChange: () => void): () => void {
  const query = globalThis.matchMedia?.(DARK_QUERY);
  if (!query) return () => {};
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
