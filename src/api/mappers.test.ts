import { describe, expect, it } from 'vitest';
import { makeEventDto, makeTrackingDto, SECRET_POD } from '../test/fixtures';
import {
  parseLocationEvent,
  parseStatusEvent,
  toPrivateDetails,
  toPublicTracking,
} from './mappers';

describe('toPublicTracking', () => {
  const dto = makeTrackingDto({ status: 'DELIVERED', proof_of_delivery: SECRET_POD });

  it('never carries the proof of delivery or the preferences', () => {
    const tracking = toPublicTracking(dto);
    const serialized = JSON.stringify(tracking);
    expect(serialized).not.toContain(SECRET_POD.photo_url);
    expect(serialized).not.toContain(SECRET_POD.received_by);
    expect(serialized).not.toContain('Gate code 4321');
    expect(tracking.hasProofOfDelivery).toBe(true);
  });

  it('exposes the private part only through toPrivateDetails', () => {
    expect(toPrivateDetails(dto)).toEqual({
      preferences: { instructions: 'Gate code 4321', safePlace: 'PORCH', leaveWithNeighbor: false },
      proofOfDelivery: {
        photoUrl: SECRET_POD.photo_url,
        receivedBy: SECRET_POD.received_by,
        deliveredAt: SECRET_POD.delivered_at,
      },
    });
  });

  it('keeps the driver position null until both coordinates are present', () => {
    expect(toPublicTracking(dto).driver?.position).toBeNull();
    const visible = makeTrackingDto({
      driver: { first_name: 'Dana', vehicle: 'Van', lat: 37.7, lng: -122.4 },
    });
    expect(toPublicTracking(visible).driver?.position).toEqual({ lat: 37.7, lng: -122.4 });
  });

  it('orders events newest first even if the API does not', () => {
    const shuffled = makeTrackingDto({
      events: [
        makeEventDto({ id: 'old', timestamp: '2026-11-27T10:00:00Z' }),
        makeEventDto({ id: 'new', timestamp: '2026-11-28T10:00:00Z' }),
      ],
    });
    expect(toPublicTracking(shuffled).events.map((e) => e.id)).toEqual(['new', 'old']);
  });
});

describe('stream payload parsing', () => {
  it('strips the proof of delivery from status events', () => {
    const update = parseStatusEvent({
      status: 'DELIVERED',
      event: makeEventDto({ id: 'evt_9', type: 'DELIVERED' }),
      proof_of_delivery: SECRET_POD,
    });
    expect(update).toMatchObject({ status: 'DELIVERED', hasProofOfDelivery: true });
    expect(JSON.stringify(update)).not.toContain(SECRET_POD.photo_url);
  });

  it.each([
    null,
    'nope',
    { status: 'TELEPORTED', event: makeEventDto() },
    { status: 'DELIVERED', event: { id: 1 } },
    { status: 'DELIVERED' },
  ])('drops malformed status events: %j', (raw) => {
    expect(parseStatusEvent(raw)).toBeNull();
  });

  it('validates location events', () => {
    expect(parseLocationEvent({ lat: 1, lng: 2, at: '2026-11-28T10:00:00Z' })).toEqual({
      lat: 1,
      lng: 2,
      at: '2026-11-28T10:00:00Z',
    });
    expect(parseLocationEvent({ lat: '1', lng: 2, at: '2026-11-28T10:00:00Z' })).toBeNull();
    expect(parseLocationEvent({ lat: 1, lng: 2, at: 'yesterday-ish' })).toBeNull();
  });
});
