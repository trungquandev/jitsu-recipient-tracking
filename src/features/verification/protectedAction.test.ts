import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/errors';
import type { Tracking } from '../../domain/tracking';
import { makeTracking } from '../../test/fixtures';
import { runProtectedAction, type ProtectedFlowDeps } from './protectedAction';

const atWarehouse = makeTracking({ status: 'AT_WAREHOUSE', availableDates: ['2026-12-01'] });
const outForDelivery = makeTracking({ status: 'OUT_FOR_DELIVERY' });

function deps(overrides: Partial<ProtectedFlowDeps> = {}) {
  let token: string | null = overrides.getToken ? null : 'valid-token';
  const d: ProtectedFlowDeps & { [k: string]: ReturnType<typeof vi.fn> | unknown } = {
    getTracking: vi.fn(() => atWarehouse as Tracking | undefined),
    refreshTracking: vi.fn(async () => outForDelivery as Tracking | undefined),
    getToken: vi.fn(() => token),
    clearToken: vi.fn(() => {
      token = null;
    }),
    requestToken: vi.fn(async () => {
      token = 'fresh-token';
      return token;
    }),
    onUncertainOutcome: vi.fn(),
    ...overrides,
  };
  return d;
}

describe('runProtectedAction', () => {
  it('does not ask or submit when the action is not allowed', async () => {
    const d = deps({ getTracking: vi.fn(() => outForDelivery) });
    const perform = vi.fn();
    const outcome = await runProtectedAction(d, 'editPreferences', perform);
    expect(outcome).toEqual({ status: 'locked', reason: 'OUT_FOR_DELIVERY', changed: false });
    expect(d.requestToken).not.toHaveBeenCalled();
    expect(perform).not.toHaveBeenCalled();
  });

  it('reuses a valid session token without asking', async () => {
    const d = deps();
    const perform = vi.fn(async (token: string) => `done with ${token}`);
    expect(await runProtectedAction(d, 'reschedule', perform)).toEqual({
      status: 'success',
      data: 'done with valid-token',
    });
    expect(d.requestToken).not.toHaveBeenCalled();
  });

  it('asks for verification when there is no token, then submits', async () => {
    const d = deps({ getToken: vi.fn(() => null) });
    const perform = vi.fn(async (token: string) => token);
    const outcome = await runProtectedAction(d, 'reschedule', perform);
    expect(d.requestToken).toHaveBeenCalledWith('reschedule', 'required');
    expect(outcome).toEqual({ status: 'success', data: 'fresh-token' });
  });

  it('stops quietly if the recipient cancels verification', async () => {
    const d = deps({ getToken: vi.fn(() => null), requestToken: vi.fn(async () => null) });
    const perform = vi.fn();
    expect(await runProtectedAction(d, 'reschedule', perform)).toEqual({ status: 'cancelled' });
    expect(perform).not.toHaveBeenCalled();
  });

  it('on 401 re-verifies and retries once with the same input', async () => {
    const d = deps();
    const input = { instructions: 'Leave by the blue door' };
    const perform = vi
      .fn<(token: string) => Promise<string>>()
      .mockRejectedValueOnce(new ApiError('unauthorized', 401, 'INVALID_TOKEN'))
      .mockImplementation(async (token) => `${input.instructions} (${token})`);

    const outcome = await runProtectedAction(d, 'editPreferences', perform);

    expect(d.clearToken).toHaveBeenCalled();
    expect(d.requestToken).toHaveBeenCalledWith('editPreferences', 'expired');
    expect(perform).toHaveBeenNthCalledWith(2, 'fresh-token');
    expect(outcome).toEqual({ status: 'success', data: 'Leave by the blue door (fresh-token)' });
  });

  it('does not loop on repeated 401s', async () => {
    const d = deps();
    const perform = vi.fn(async () => {
      throw new ApiError('unauthorized', 401, 'INVALID_TOKEN');
    });
    const outcome = await runProtectedAction(d, 'editPreferences', perform);
    expect(outcome.status).toBe('failed');
    expect(perform).toHaveBeenCalledTimes(2);
  });

  it('on 409 refreshes and explains with the new status', async () => {
    const d = deps();
    const perform = vi.fn(async () => {
      throw new ApiError('conflict', 409, 'PREFERENCES_LOCKED');
    });
    const outcome = await runProtectedAction(d, 'editPreferences', perform);
    expect(d.refreshTracking).toHaveBeenCalled();
    expect(outcome).toEqual({ status: 'locked', reason: 'OUT_FOR_DELIVERY', changed: true });
  });

  it('on 422 returns the field errors', async () => {
    const d = deps();
    const perform = vi.fn(async () => {
      throw new ApiError('validation', 422, 'VALIDATION_FAILED', { instructions: 'TOO_LONG' });
    });
    expect(await runProtectedAction(d, 'editPreferences', perform)).toEqual({
      status: 'invalid',
      fields: { instructions: 'TOO_LONG' },
    });
  });

  it('on a network or server error refreshes, because a write may have gone through', async () => {
    const d = deps();
    const error = new ApiError('network', null, null);
    const outcome = await runProtectedAction(d, 'reschedule', async () => {
      throw error;
    });
    expect(outcome).toEqual({ status: 'failed', error });
    expect(d.onUncertainOutcome).toHaveBeenCalled();
  });
});
