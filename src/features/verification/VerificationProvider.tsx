import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTrackingApi } from '../../data/ApiContext';
import { trackingKeys, trackingQuery } from '../../data/trackingQueries';
import { verificationStore } from '../../data/verificationStore';
import type { ProtectedAction } from '../../domain/policy';
import type { Tracking } from '../../domain/tracking';
import {
  runProtectedAction,
  type ProtectedOutcome,
  type VerificationReason,
} from './protectedAction';
import { VerifyDialog } from './VerifyDialog';

type RequestToken = (action: ProtectedAction, reason: VerificationReason) => Promise<string | null>;

const VerificationContext = createContext<{ code: string; requestToken: RequestToken } | null>(
  null,
);

interface PendingRequest {
  action: ProtectedAction;
  reason: VerificationReason;
  resolve: (token: string | null) => void;
}

/** Owns the single verification dialog for one tracking and exposes it as a promise. */
export function VerificationProvider({ code, children }: { code: string; children: ReactNode }) {
  const [pending, setPending] = useState<PendingRequest | null>(null);
  const inflight = useRef<Promise<string | null> | null>(null);

  const requestToken = useCallback<RequestToken>((action, reason) => {
    // Two clicks, one dialog.
    if (inflight.current) return inflight.current;
    const promise: Promise<string | null> = new Promise((resolve) => {
      setPending({
        action,
        reason,
        resolve: (token) => {
          // A late answer from a dialog that was already closed must not close a newer one.
          if (inflight.current !== promise) return;
          inflight.current = null;
          setPending(null);
          resolve(token);
        },
      });
    });
    inflight.current = promise;
    return promise;
  }, []);

  const value = useMemo(() => ({ code, requestToken }), [code, requestToken]);
  return (
    <VerificationContext.Provider value={value}>
      {children}
      {pending && (
        <VerifyDialog
          code={code}
          action={pending.action}
          reason={pending.reason}
          onVerified={(token) => pending.resolve(token)}
          onCancel={() => pending.resolve(null)}
        />
      )}
    </VerificationContext.Provider>
  );
}

/**
 * Returns `run(action, perform)`: the protected flow bound to this tracking, its cache and its
 * verification dialog.
 */
export function useProtectedAction() {
  const context = useContext(VerificationContext);
  if (!context) throw new Error('useProtectedAction must be used inside <VerificationProvider>');
  const { code, requestToken } = context;
  const api = useTrackingApi();
  const queryClient = useQueryClient();

  return useCallback(
    <T,>(
      action: ProtectedAction,
      perform: (token: string) => Promise<T>,
    ): Promise<ProtectedOutcome<T>> =>
      runProtectedAction(
        {
          getTracking: () => queryClient.getQueryData<Tracking>(trackingKeys.detail(code)),
          refreshTracking: () =>
            queryClient.fetchQuery({ ...trackingQuery(api, code), staleTime: 0 }),
          getToken: () => verificationStore.getToken(code),
          clearToken: () => verificationStore.clear(code),
          requestToken,
          onUncertainOutcome: () =>
            void queryClient.invalidateQueries({ queryKey: trackingKeys.detail(code) }),
        },
        action,
        perform,
      ),
    [api, code, queryClient, requestToken],
  );
}
