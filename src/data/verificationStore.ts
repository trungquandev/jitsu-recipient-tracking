import type { Verification } from '../api/trackingApi';

/**
 * Verification tokens, one per tracking code, kept in sessionStorage: the recipient stays
 * verified across reloads of that tab ("for the rest of the session") and the token is gone
 * when the tab is closed. Tokens are treated as expired a little early so we do not start a
 * change with a token that dies in flight; a 401 is still handled by the protected flow.
 *
 * Trade-off: sessionStorage is readable by any script on the origin (XSS). An httpOnly,
 * SameSite cookie set by the backend would be safer but needs an API change (see README).
 */
const PREFIX = 'jitsu:verification:';
export const EXPIRY_MARGIN_MS = 10_000;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function safeSessionStorage(): StorageLike {
  const memory = new Map<string, string>();
  const fallback: StorageLike = {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => void memory.set(k, v),
    removeItem: (k) => void memory.delete(k),
  };
  try {
    // Throws in some privacy modes and in sandboxed/third-party iframes.
    const storage = window.sessionStorage;
    const probe = `${PREFIX}probe`;
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return fallback;
  }
}

export class VerificationStore {
  private listeners = new Set<() => void>();

  constructor(
    private readonly storage: StorageLike = safeSessionStorage(),
    private readonly now: () => number = () => Date.now(),
  ) {}

  /** The stored verification for `code` if it is still usable, otherwise null. */
  get(code: string): Verification | null {
    const raw = this.storage.getItem(PREFIX + code);
    if (!raw) return null;
    try {
      const value = JSON.parse(raw) as Verification;
      if (typeof value.token !== 'string' || typeof value.expiresAt !== 'number') throw new Error();
      if (value.expiresAt - EXPIRY_MARGIN_MS <= this.now()) {
        this.storage.removeItem(PREFIX + code);
        return null;
      }
      return value;
    } catch {
      this.storage.removeItem(PREFIX + code);
      return null;
    }
  }

  /** Stable primitive for useSyncExternalStore (expiry is enforced by `useVerification`). */
  getToken(code: string): string | null {
    return this.get(code)?.token ?? null;
  }

  set(code: string, verification: Verification): void {
    this.storage.setItem(PREFIX + code, JSON.stringify(verification));
    this.emit();
  }

  clear(code: string): void {
    if (this.storage.getItem(PREFIX + code) === null) return;
    this.storage.removeItem(PREFIX + code);
    this.emit();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}

export const verificationStore = new VerificationStore();
