/**
 * THE protected-action flow, implemented once and used for viewing the proof of delivery,
 * editing preferences and rescheduling:
 *
 *   1. still allowed?   policy check on the latest data (no request if it is not)
 *   2. verified?        reuse the session token, or ask for the postal code
 *   3. submit
 *   4. 401 → the token expired/was revoked: ask again, then retry once with the same input
 *            (the caller's form state is untouched, so nothing typed is lost)
 *      409 → it became locked meanwhile: refetch, re-run the policy to explain why
 *      422 → hand the per-field reasons back to the form
 *      other → report; for writes, refresh so the page shows whether it went through
 *
 * Adding a protected action = a rule in domain/policy.ts + one call to this flow.
 * Framework-free so every branch is unit tested; `useProtectedAction` wires it to React.
 */
import { isApiError, type ApiError } from '../../api/errors';
import { getActionAvailability, type LockReason, type ProtectedAction } from '../../domain/policy';
import type { Tracking } from '../../domain/tracking';

export type VerificationReason = 'required' | 'expired';

export type ProtectedOutcome<T> =
  | { status: 'success'; data: T }
  | { status: 'cancelled' }
  /** `changed`: the API refused (409) although our data said it was allowed. */
  | { status: 'locked'; reason: LockReason | null; changed: boolean }
  | { status: 'invalid'; fields: Record<string, string> }
  | { status: 'failed'; error: ApiError };

export interface ProtectedFlowDeps {
  getTracking(): Tracking | undefined;
  refreshTracking(): Promise<Tracking | undefined>;
  getToken(): string | null;
  clearToken(): void;
  /** Shows the verification dialog; resolves with a fresh token, or null if cancelled. */
  requestToken(action: ProtectedAction, reason: VerificationReason): Promise<string | null>;
  /** A write failed without a definite answer (network/5xx): refresh what the user sees. */
  onUncertainOutcome(): void;
}

function lockedOutcome(tracking: Tracking | undefined, action: ProtectedAction, changed: boolean) {
  const availability = tracking ? getActionAvailability(tracking, action) : null;
  return {
    status: 'locked' as const,
    reason: availability?.state === 'locked' ? availability.reason : null,
    changed,
  };
}

export async function runProtectedAction<T>(
  deps: ProtectedFlowDeps,
  action: ProtectedAction,
  perform: (token: string) => Promise<T>,
): Promise<ProtectedOutcome<T>> {
  // 1. Still allowed with what we know?
  const known = deps.getTracking();
  if (known && getActionAvailability(known, action).state !== 'available') {
    return lockedOutcome(known, action, false);
  }

  // 2. Verified?
  let token = deps.getToken() ?? (await deps.requestToken(action, 'required'));
  if (!token) return { status: 'cancelled' };

  // 3-4. Submit, with exactly one re-verification on 401.
  for (let attempt = 0; ; attempt++) {
    try {
      return { status: 'success', data: await perform(token) };
    } catch (error) {
      if (!isApiError(error)) throw error;
      switch (error.kind) {
        case 'unauthorized':
          deps.clearToken();
          if (attempt > 0) return { status: 'failed', error };
          token = await deps.requestToken(action, 'expired');
          if (!token) return { status: 'cancelled' };
          continue;
        case 'conflict': {
          const fresh = await deps.refreshTracking().catch(() => undefined);
          return lockedOutcome(fresh ?? deps.getTracking(), action, true);
        }
        case 'validation':
          return { status: 'invalid', fields: error.fields };
        default:
          deps.onUncertainOutcome();
          return { status: 'failed', error };
      }
    }
  }
}
