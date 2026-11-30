/**
 * The anti-corruption layer between the wire format and the app.
 *
 * Privacy is enforced here, at the earliest possible point: `toPublicTracking` simply has no
 * code path that copies `proof_of_delivery` or `preferences`, so the public cache, React state
 * and DevTools never see them, and no hidden <img> can request the photo. The API sends the
 * POD in the public response; the README recommends the backend stop doing so.
 */
import type {
  LocationStreamEventDto,
  PreferencesDto,
  PreferencesPatchDto,
  ProofOfDeliveryDto,
  StatusStreamEventDto,
  TrackingDto,
  TrackingEventDto,
} from './contract';
import { TRACKING_STATUSES } from './contract';
import type {
  DriverLocation,
  Preferences,
  PrivateDetails,
  ProofOfDelivery,
  StatusUpdate,
  Tracking,
  TrackingEvent,
} from '../domain/tracking';

export function toTrackingEvent(dto: TrackingEventDto): TrackingEvent {
  return {
    id: dto.id,
    type: dto.type,
    timestamp: dto.timestamp,
    description: dto.description,
    location: dto.location ?? null,
  };
}

function byNewestFirst(a: TrackingEvent, b: TrackingEvent): number {
  return Date.parse(b.timestamp) - Date.parse(a.timestamp);
}

export function toPublicTracking(dto: TrackingDto): Tracking {
  const hasPosition = typeof dto.driver?.lat === 'number' && typeof dto.driver?.lng === 'number';
  return {
    code: dto.tracking_code,
    senderName: dto.sender_name,
    branding: dto.branding
      ? { logoUrl: dto.branding.logo_url, primaryColor: dto.branding.primary_color }
      : null,
    recipientFirstName: dto.recipient_first_name,
    addressMasked: dto.address_masked,
    status: dto.status,
    eta: { start: dto.eta_start, end: dto.eta_end },
    driver: dto.driver
      ? {
          firstName: dto.driver.first_name,
          vehicle: dto.driver.vehicle,
          position: hasPosition ? { lat: dto.driver.lat!, lng: dto.driver.lng! } : null,
        }
      : null,
    destination: { lat: dto.destination.lat, lng: dto.destination.lng },
    // The contract promises newest first; sorting defensively costs nothing.
    events: dto.events.map(toTrackingEvent).sort(byNewestFirst),
    rescheduleCount: dto.reschedule_count,
    availableDates: [...dto.available_dates],
    hasProofOfDelivery: dto.proof_of_delivery != null,
  };
}

function toPreferences(dto: PreferencesDto): Preferences {
  return {
    instructions: dto.instructions ?? '',
    safePlace: dto.safe_place,
    leaveWithNeighbor: dto.leave_with_neighbor,
  };
}

function toProofOfDelivery(dto: ProofOfDeliveryDto): ProofOfDelivery {
  return { photoUrl: dto.photo_url, receivedBy: dto.received_by, deliveredAt: dto.delivered_at };
}

/** Only called on responses to requests that carried a valid token. */
export function toPrivateDetails(dto: TrackingDto): PrivateDetails {
  return {
    preferences: toPreferences(dto.preferences),
    proofOfDelivery: dto.proof_of_delivery ? toProofOfDelivery(dto.proof_of_delivery) : null,
  };
}

export function toPreferencesPatch(patch: Partial<Preferences>): PreferencesPatchDto {
  const dto: PreferencesPatchDto = {};
  if (patch.instructions !== undefined) dto.instructions = patch.instructions;
  if (patch.safePlace !== undefined) dto.safe_place = patch.safePlace;
  if (patch.leaveWithNeighbor !== undefined) dto.leave_with_neighbor = patch.leaveWithNeighbor;
  return dto;
}

// ----------------------------------------------------------------------------- stream payloads
// Stream events patch the cache directly, so they are shape-checked before use. A malformed
// event is dropped (the next resync repairs any gap) rather than crashing the page.

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isIsoInstant = (v: unknown): v is string =>
  typeof v === 'string' && !Number.isNaN(Date.parse(v));

export function parseLocationEvent(raw: unknown): DriverLocation | null {
  if (!isRecord(raw)) return null;
  const { lat, lng, at } = raw as Partial<LocationStreamEventDto>;
  if (!isFiniteNumber(lat) || !isFiniteNumber(lng) || !isIsoInstant(at)) return null;
  return { lat, lng, at };
}

export function parseStatusEvent(raw: unknown): StatusUpdate | null {
  if (!isRecord(raw)) return null;
  const { status, event, proof_of_delivery } = raw as Partial<StatusStreamEventDto>;
  if (!TRACKING_STATUSES.includes(status as never)) return null;
  if (!isRecord(event) || typeof event.id !== 'string' || !isIsoInstant(event.timestamp)) {
    return null;
  }
  return {
    status: status!,
    event: toTrackingEvent(event as TrackingEventDto),
    // Only the fact that a POD exists crosses this line, never its content.
    hasProofOfDelivery: proof_of_delivery != null,
  };
}
