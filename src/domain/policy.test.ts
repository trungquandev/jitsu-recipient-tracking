import { describe, expect, it } from 'vitest';
import { getActionPolicy, reschedulesLeft, type ActionPolicy } from './policy';
import type { Tracking, TrackingStatus } from './tracking';

const input = (
  status: TrackingStatus,
  overrides: Partial<
    Pick<Tracking, 'rescheduleCount' | 'availableDates' | 'hasProofOfDelivery'>
  > = {},
) => ({
  status,
  rescheduleCount: 0,
  availableDates: ['2026-12-01', '2026-12-02'],
  hasProofOfDelivery: status === 'DELIVERED',
  ...overrides,
});

describe('getActionPolicy by status', () => {
  it.each<[TrackingStatus, ActionPolicy]>([
    [
      'LABEL_CREATED',
      {
        viewProofOfDelivery: { state: 'hidden' },
        editPreferences: { state: 'available' },
        reschedule: { state: 'available' },
      },
    ],
    [
      'AT_WAREHOUSE',
      {
        viewProofOfDelivery: { state: 'hidden' },
        editPreferences: { state: 'available' },
        reschedule: { state: 'available' },
      },
    ],
    [
      'OUT_FOR_DELIVERY',
      {
        viewProofOfDelivery: { state: 'hidden' },
        editPreferences: { state: 'locked', reason: 'OUT_FOR_DELIVERY' },
        reschedule: { state: 'locked', reason: 'OUT_FOR_DELIVERY' },
      },
    ],
    [
      'DELIVERED',
      {
        viewProofOfDelivery: { state: 'available' },
        editPreferences: { state: 'hidden' },
        reschedule: { state: 'hidden' },
      },
    ],
    [
      'FAILED_ATTEMPT',
      {
        viewProofOfDelivery: { state: 'hidden' },
        editPreferences: { state: 'locked', reason: 'DELIVERY_ATTEMPTED' },
        reschedule: { state: 'available' },
      },
    ],
  ])('%s', (status, expected) => {
    expect(getActionPolicy(input(status))).toEqual(expected);
  });
});

describe('reschedule limits', () => {
  it('allows the second reschedule', () => {
    expect(getActionPolicy(input('AT_WAREHOUSE', { rescheduleCount: 1 })).reschedule).toEqual({
      state: 'available',
    });
  });

  it.each<TrackingStatus>(['LABEL_CREATED', 'AT_WAREHOUSE', 'FAILED_ATTEMPT'])(
    'locks after two reschedules (%s)',
    (status) => {
      expect(getActionPolicy(input(status, { rescheduleCount: 2 })).reschedule).toEqual({
        state: 'locked',
        reason: 'RESCHEDULE_LIMIT_REACHED',
      });
    },
  );

  it('locks when there is no date to move to', () => {
    expect(getActionPolicy(input('AT_WAREHOUSE', { availableDates: [] })).reschedule).toEqual({
      state: 'locked',
      reason: 'NO_AVAILABLE_DATES',
    });
  });

  it('counts remaining reschedules without going negative', () => {
    expect(reschedulesLeft({ rescheduleCount: 0 })).toBe(2);
    expect(reschedulesLeft({ rescheduleCount: 5 })).toBe(0);
  });
});

describe('proof of delivery', () => {
  it('explains a delivered package without a photo', () => {
    expect(
      getActionPolicy(input('DELIVERED', { hasProofOfDelivery: false })).viewProofOfDelivery,
    ).toEqual({ state: 'locked', reason: 'NO_PROOF_OF_DELIVERY' });
  });
});
