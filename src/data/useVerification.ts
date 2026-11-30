import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';
import { trackingKeys } from './trackingQueries';
import { EXPIRY_MARGIN_MS, verificationStore } from './verificationStore';

/**
 * Whether the recipient is currently verified for `code`. When the token expires (or is
 * rejected), every piece of private data for that tracking is removed from memory, so the
 * photo disappears on a shared phone instead of lingering until a reload.
 */
export function useVerification(code: string): { token: string | null } {
  const queryClient = useQueryClient();
  const token = useSyncExternalStore(verificationStore.subscribe, () =>
    verificationStore.getToken(code),
  );

  useEffect(() => {
    if (!token) {
      queryClient.removeQueries({ queryKey: trackingKeys.private(code) });
      return;
    }
    const expiresAt = verificationStore.get(code)?.expiresAt;
    if (expiresAt === undefined) return;
    const timer = setTimeout(
      () => verificationStore.clear(code),
      Math.max(0, expiresAt - EXPIRY_MARGIN_MS - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [code, token, queryClient]);

  return { token };
}
