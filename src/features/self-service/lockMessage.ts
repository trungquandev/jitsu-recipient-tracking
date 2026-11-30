import type { LockReason, ProtectedAction } from '../../domain/policy';
import { en, type MessageKey } from '../../i18n/en';

/** Maps a policy decision to its plain-language explanation ("lock.<action>.<reason>"). */
export function lockMessageKey(action: ProtectedAction, reason: LockReason | null): MessageKey {
  const key = `lock.${action}.${reason}`;
  return reason && key in en ? (key as MessageKey) : 'lock.generic';
}
