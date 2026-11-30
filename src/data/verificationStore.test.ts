import { describe, expect, it } from 'vitest';
import { EXPIRY_MARGIN_MS, VerificationStore } from './verificationStore';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    map,
  };
}

describe('VerificationStore', () => {
  it('keeps one token per tracking code', () => {
    const store = new VerificationStore(memoryStorage(), () => 0);
    store.set('JT-1', { token: 'a', expiresAt: 60_000 });
    expect(store.getToken('JT-1')).toBe('a');
    expect(store.getToken('JT-2')).toBeNull();
  });

  it('treats a token as expired slightly before its real expiry', () => {
    let now = 0;
    const store = new VerificationStore(memoryStorage(), () => now);
    store.set('JT-1', { token: 'a', expiresAt: 60_000 });
    now = 60_000 - EXPIRY_MARGIN_MS - 1;
    expect(store.getToken('JT-1')).toBe('a');
    now = 60_000 - EXPIRY_MARGIN_MS;
    expect(store.getToken('JT-1')).toBeNull();
  });

  it('discards corrupted entries', () => {
    const storage = memoryStorage();
    storage.setItem('jitsu:verification:JT-1', '{not json');
    const store = new VerificationStore(storage, () => 0);
    expect(store.get('JT-1')).toBeNull();
    expect(storage.map.size).toBe(0);
  });

  it('notifies subscribers on change only', () => {
    const store = new VerificationStore(memoryStorage(), () => 0);
    let calls = 0;
    store.subscribe(() => calls++);
    store.clear('JT-1'); // nothing stored: no notification
    store.set('JT-1', { token: 'a', expiresAt: 60_000 });
    store.clear('JT-1');
    expect(calls).toBe(2);
  });
});
