import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  applyTheme,
  browserThemeEnvironment,
  resolveTheme,
  subscribeToSystemTheme,
  toggleTheme,
  type Theme,
} from './theme';

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function subscribe(listener: () => void) {
  listeners.add(listener);
  const unsubscribeSystem = subscribeToSystemTheme(notify);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith('jitsu:theme')) notify();
  };
  window.addEventListener('storage', onStorage); // other tabs
  return () => {
    listeners.delete(listener);
    unsubscribeSystem();
    window.removeEventListener('storage', onStorage);
  };
}

const getSnapshot = () => resolveTheme(browserThemeEnvironment);

export function useTheme(): { theme: Theme; toggle: () => void } {
  const theme = useSyncExternalStore(subscribe, getSnapshot, () => 'light' as Theme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggle = useCallback(() => {
    toggleTheme(browserThemeEnvironment);
    notify();
  }, []);

  return { theme, toggle };
}
