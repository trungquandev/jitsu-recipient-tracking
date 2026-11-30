/**
 * Wire types for the tracking API, transcribed 1:1 from the API contract.
 *
 * These describe what travels over HTTP/SSE (snake_case, ISO strings) and are shared by the
 * client and the mock server so the two cannot silently drift apart. UI code never imports
 * from here directly: it works with the domain types in `src/domain`, which the data layer
 * derives from these (e.g. with `proof_of_delivery` stripped).
 */

export const TRACKING_STATUSES = [
  'LABEL_CREATED',
  'AT_WAREHOUSE',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'FAILED_ATTEMPT',
] as const;
export type TrackingStatus = (typeof TRACKING_STATUSES)[number];

export type TrackingEventType = TrackingStatus | 'RESCHEDULED';

export const SAFE_PLACES = ['NONE', 'PORCH', 'BACK_DOOR', 'GARAGE', 'MAILROOM'] as const;
export type SafePlace = (typeof SAFE_PLACES)[number];

/** ISO-8601 instant in UTC, e.g. "2026-11-28T14:00:00Z". */
export type IsoDateTime = string;
/** Calendar date without time or zone, e.g. "2026-12-01". */
export type IsoCalendarDate = string;

export interface LatLng {
  lat: number;
  lng: number;
}

export interface BrandingDto {
  logo_url: string;
  primary_color: string;
}

export interface DriverDto {
  first_name: string;
  vehicle: string;
  lat?: number | null;
  lng?: number | null;
}

export interface TrackingEventDto {
  id: string;
  type: TrackingEventType;
  timestamp: IsoDateTime;
  description: string;
  location?: string | null;
}

export interface PreferencesDto {
  instructions: string;
  safe_place: SafePlace;
  leave_with_neighbor: boolean;
}

export interface ProofOfDeliveryDto {
  photo_url: string;
  received_by: string;
  delivered_at: IsoDateTime;
}

export interface TrackingDto {
  tracking_code: string;
  sender_name: string;
  branding: BrandingDto | null;
  recipient_first_name: string;
  address_masked: string;
  status: TrackingStatus;
  eta_start: IsoDateTime;
  eta_end: IsoDateTime;
  driver: DriverDto | null;
  destination: LatLng;
  /** Newest first. */
  events: TrackingEventDto[];
  preferences: PreferencesDto;
  reschedule_count: number;
  available_dates: IsoCalendarDate[];
  proof_of_delivery: ProofOfDeliveryDto | null;
}

export interface VerifyRequestDto {
  postal_code: string;
}

export interface VerifyResponseDto {
  token: string;
  expires_at: IsoDateTime;
}

export type PreferencesPatchDto = Partial<PreferencesDto>;

export interface RescheduleRequestDto {
  date: IsoCalendarDate;
}

/** SSE `location` event payload. */
export interface LocationStreamEventDto {
  lat: number;
  lng: number;
  at: IsoDateTime;
}

/** SSE `status` event payload. */
export interface StatusStreamEventDto {
  status: TrackingStatus;
  event: TrackingEventDto;
  proof_of_delivery?: ProofOfDeliveryDto | null;
}

/**
 * Error codes named by the contract, plus the ones this project assumes for cases the contract
 * leaves open (documented in the README):
 * - 401 bodies use INVALID_POSTAL_CODE / INVALID_TOKEN
 * - 422 bodies use VALIDATION_FAILED with an optional per-field map
 */
export type ApiErrorCode =
  | 'TRACKING_NOT_FOUND'
  | 'PREFERENCES_LOCKED'
  | 'RESCHEDULE_NOT_ALLOWED'
  | 'INVALID_POSTAL_CODE'
  | 'INVALID_TOKEN'
  | 'VALIDATION_FAILED'
  | 'SERVICE_UNAVAILABLE';

export interface ApiErrorBodyDto {
  error: ApiErrorCode | (string & {});
  message?: string;
  /** Field name → machine-readable reason, only on 422. */
  fields?: Record<string, string>;
}
