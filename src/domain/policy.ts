/**
 * The single place that decides what a recipient may do with a tracking.
 *
 * Used by the UI to decide which actions to offer and how to explain the locked ones, by the
 * protected-action flow to re-check an action right before submitting, and by the tests. No
 * component compares statuses itself.
 *
 * The API enforces the same rules; this module exists so the UI does not offer actions that
 * would be rejected. When the two disagree (e.g. the status changed meanwhile), the API wins
 * and the flow refetches and re-evaluates this policy to explain why.
 */
import type { Tracking, TrackingStatus } from './tracking';

export const MAX_RESCHEDULES = 2;
export const MAX_INSTRUCTIONS_LENGTH = 250;

export const PROTECTED_ACTIONS = ['viewProofOfDelivery', 'editPreferences', 'reschedule'] as const;
export type ProtectedAction = (typeof PROTECTED_ACTIONS)[number];

/** Machine-readable reasons; the UI maps each to a plain-language sentence. */
export type LockReason =
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERY_ATTEMPTED'
  | 'RESCHEDULE_LIMIT_REACHED'
  | 'NO_AVAILABLE_DATES'
  | 'NO_PROOF_OF_DELIVERY';

export type ActionAvailability =
  /** Offer the action. */
  | { state: 'available' }
  /** Show the action as unavailable and explain why. */
  | { state: 'locked'; reason: LockReason }
  /** Irrelevant at this stage (e.g. proof of delivery before delivery): don't mention it. */
  | { state: 'hidden' };

export type ActionPolicy = Record<ProtectedAction, ActionAvailability>;

const available: ActionAvailability = { state: 'available' };
const hidden: ActionAvailability = { state: 'hidden' };
const locked = (reason: LockReason): ActionAvailability => ({ state: 'locked', reason });

const PREFERENCES_EDITABLE: readonly TrackingStatus[] = ['LABEL_CREATED', 'AT_WAREHOUSE'];
const RESCHEDULABLE: readonly TrackingStatus[] = [
  'LABEL_CREATED',
  'AT_WAREHOUSE',
  'FAILED_ATTEMPT',
];

type PolicyInput = Pick<
  Tracking,
  'status' | 'rescheduleCount' | 'availableDates' | 'hasProofOfDelivery'
>;

function proofOfDelivery(t: PolicyInput): ActionAvailability {
  if (t.status !== 'DELIVERED') return hidden;
  return t.hasProofOfDelivery ? available : locked('NO_PROOF_OF_DELIVERY');
}

function editPreferences(t: PolicyInput): ActionAvailability {
  if (PREFERENCES_EDITABLE.includes(t.status)) return available;
  switch (t.status) {
    case 'OUT_FOR_DELIVERY':
      return locked('OUT_FOR_DELIVERY');
    case 'FAILED_ATTEMPT':
      // The brief only allows LABEL_CREATED / AT_WAREHOUSE; see README assumptions.
      return locked('DELIVERY_ATTEMPTED');
    default:
      return hidden;
  }
}

function reschedule(t: PolicyInput): ActionAvailability {
  if (t.status === 'OUT_FOR_DELIVERY') return locked('OUT_FOR_DELIVERY');
  if (!RESCHEDULABLE.includes(t.status)) return hidden;
  if (t.rescheduleCount >= MAX_RESCHEDULES) return locked('RESCHEDULE_LIMIT_REACHED');
  if (t.availableDates.length === 0) return locked('NO_AVAILABLE_DATES');
  return available;
}

const rules: Record<ProtectedAction, (t: PolicyInput) => ActionAvailability> = {
  viewProofOfDelivery: proofOfDelivery,
  editPreferences,
  reschedule,
};

export function getActionPolicy(tracking: PolicyInput): ActionPolicy {
  return {
    viewProofOfDelivery: rules.viewProofOfDelivery(tracking),
    editPreferences: rules.editPreferences(tracking),
    reschedule: rules.reschedule(tracking),
  };
}

export function getActionAvailability(
  tracking: PolicyInput,
  action: ProtectedAction,
): ActionAvailability {
  return rules[action](tracking);
}

export function reschedulesLeft(tracking: Pick<Tracking, 'rescheduleCount'>): number {
  return Math.max(0, MAX_RESCHEDULES - tracking.rescheduleCount);
}

/** The driver's position is only ever shown while the package is out for delivery. */
export function canShowDriverLocation(status: TrackingStatus): boolean {
  return status === 'OUT_FOR_DELIVERY';
}
