import type { TrackingDto, TrackingEventDto } from '../api/contract';
import { toPublicTracking } from '../api/mappers';
import type { Tracking, TrackingEvent } from '../domain/tracking';

export function makeEventDto(overrides: Partial<TrackingEventDto> = {}): TrackingEventDto {
  return {
    id: 'evt_1',
    type: 'OUT_FOR_DELIVERY',
    timestamp: '2026-11-28T16:00:00Z',
    description: 'Out for delivery',
    location: 'San Francisco, CA',
    ...overrides,
  };
}

export function makeTrackingDto(overrides: Partial<TrackingDto> = {}): TrackingDto {
  return {
    tracking_code: 'JT-1004',
    sender_name: 'Pixel Gadgets',
    branding: null,
    recipient_first_name: 'Chris',
    address_masked: '9•• De Haro St, San Francisco',
    status: 'OUT_FOR_DELIVERY',
    eta_start: '2026-11-28T22:00:00Z',
    eta_end: '2026-11-29T00:00:00Z',
    driver: { first_name: 'Dana', vehicle: 'Grey van', lat: null, lng: null },
    destination: { lat: 37.7605, lng: -122.4009 },
    events: [
      makeEventDto(),
      makeEventDto({
        id: 'evt_0',
        type: 'AT_WAREHOUSE',
        timestamp: '2026-11-28T08:00:00Z',
        description: 'Arrived at Jitsu facility',
      }),
    ],
    preferences: {
      instructions: 'Gate code 4321',
      safe_place: 'PORCH',
      leave_with_neighbor: false,
    },
    reschedule_count: 0,
    available_dates: [],
    proof_of_delivery: null,
    ...overrides,
  };
}

export function makeTracking(overrides: Partial<Tracking> = {}): Tracking {
  return { ...toPublicTracking(makeTrackingDto()), ...overrides };
}

export function makeEvent(overrides: Partial<TrackingEvent> = {}): TrackingEvent {
  return {
    id: 'evt_x',
    type: 'OUT_FOR_DELIVERY',
    timestamp: '2026-11-28T16:00:00Z',
    description: '',
    location: null,
    ...overrides,
  };
}

export const SECRET_POD = {
  photo_url: 'https://cdn.example/pod/secret-photo.jpg',
  received_by: 'Secret Receiver',
  delivered_at: '2026-11-28T19:42:00Z',
};
