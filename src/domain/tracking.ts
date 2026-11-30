/**
 * Domain model used by the whole UI. The data layer maps API DTOs into these types at the
 * boundary (src/api/mappers.ts), so components never depend on the wire format, and so that
 * private data (proof of delivery) can be dropped before it reaches any cache or component.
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
 * Public tracking data. Deliberately has no proof-of-delivery payload: only a flag saying one
 * exists. The photo, recipient name and time are fetched separately once verified.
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
  preferences: Preferences;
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
