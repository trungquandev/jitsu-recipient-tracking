import { useSyncExternalStore } from 'react';
import type { DateContext } from '../domain/datetime';
import { useI18n } from './I18nProvider';

/**
 * One shared clock for the whole page (a single interval, however many components read it), so
 * "Today" becomes "Yesterday" after midnight and "running late" appears without a reload.
 */
const TICK_MS = 30_000;
let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export function useNow(): number {
  return useSyncExternalStore(subscribe, () => now);
}

function isValidTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/**
 * The recipient's zone is the device's zone. `?tz=Area/City` overrides it, which is handy to
 * demo and QA the formatting without changing the OS clock.
 */
export function recipientTimeZone(): string {
  const override = new URLSearchParams(globalThis.location?.search ?? '').get('tz');
  if (override && isValidTimeZone(override)) return override;
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

const timeZone = recipientTimeZone();

export function useDateContext(): DateContext {
  const { intlLocale } = useI18n();
  return { now: useNow(), timeZone, locale: intlLocale };
}
