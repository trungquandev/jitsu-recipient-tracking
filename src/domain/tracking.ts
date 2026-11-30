/**
 * Domain model used by the whole UI. The data layer maps API DTOs into these types at the
 * boundary (src/api/mappers.ts), so components never depend on the wire format, and so that
 * private data is split off before it reaches any cache or component.
 *
 * Public vs private:
 * - `Tracking` is what anyone holding the tracking code may see.
 * - `PrivateDetails` (proof of delivery, delivery preferences) is only fetched with a valid
 *   verification token and is dropped again when the token expires. The brief only requires
 *   this for the POD; preferences are treated the same way because delivery instructions
 *   routinely contain gate or door codes.
 */
import type { SafePlace, TrackingEventType, TrackingStatus } from '../api/contract';

export type { SafePlace, TrackingEventType, TrackingStatus };
export { SAFE_PLACES, TRACKING_STATUSES } from '../api/contract';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Branding {
  logoUrl: string;
  primaryColor: string;
}

export interface Driver {
  firstName: string;
  vehicle: string;
  /** Null until the driver is nearby; afterwards kept fresh by the stream. */
  position: LatLng | null;
}

export interface TrackingEvent {
  id: string;
  type: TrackingEventType;
  /** ISO-8601 UTC instant. */
  timestamp: string;
  description: string;
  location: string | null;
}

export interface Preferences {
  instructions: string;
  safePlace: SafePlace;
  leaveWithNeighbor: boolean;
}

/**
 * Public tracking data. Deliberately has no proof-of-delivery payload (only a flag saying one
 * exists) and no preferences: see `PrivateDetails`.
 */
export interface Tracking {
  code: string;
  senderName: string;
  branding: Branding | null;
  recipientFirstName: string;
  addressMasked: string;
  status: TrackingStatus;
  eta: { start: string; end: string };
  driver: Driver | null;
  destination: LatLng;
  /** Newest first. */
  events: TrackingEvent[];
  rescheduleCount: number;
  /** Calendar dates ("YYYY-MM-DD"), not instants. */
  availableDates: string[];
  hasProofOfDelivery: boolean;
}

export interface ProofOfDelivery {
  photoUrl: string;
  receivedBy: string;
  deliveredAt: string;
}

/** Only available to a verified recipient. */
export interface PrivateDetails {
  preferences: Preferences;
  proofOfDelivery: ProofOfDelivery | null;
}

/** A `status` stream event, already stripped of any private payload. */
export interface StatusUpdate {
  status: TrackingStatus;
  event: TrackingEvent;
  hasProofOfDelivery: boolean;
}

export interface DriverLocation extends LatLng {
  /** ISO-8601 UTC instant the position was recorded. */
  at: string;
}

/** Main path shown by the progress indicator. FAILED_ATTEMPT branches off the last step. */
export const PROGRESS_STEPS = [
  'LABEL_CREATED',
  'AT_WAREHOUSE',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
] as const satisfies readonly TrackingStatus[];

export function isTerminal(status: TrackingStatus): boolean {
  return status === 'DELIVERED';
}
