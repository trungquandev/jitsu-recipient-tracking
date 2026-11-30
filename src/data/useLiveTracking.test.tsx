import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/errors';
import { toPublicTracking } from '../api/mappers';
import { createFakeApi } from '../test/fakeApi';
import { makeTrackingDto } from '../test/fixtures';
import { renderApp } from '../test/renderApp';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-28T20:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('live resync failures', () => {
  it('do not put the page into its "could not refresh" state', async () => {
    const { api, streams } = createFakeApi({ 'JT-1004': makeTrackingDto() });
    renderApp('/track/JT-1004', api);
    await screen.findByRole('heading', { level: 1, name: /^(Arriving|Your driver)/ });
    await waitFor(() => expect(streams).toHaveLength(1));

    // The resync snapshot hits a 503: the sync reconnects later; the page stays calm.
    vi.mocked(api.getTracking).mockRejectedValueOnce(
      new ApiError('server', 503, 'SERVICE_UNAVAILABLE'),
    );
    await act(async () => streams[0]!.onOpen());
    expect(screen.queryByText(/couldn’t refresh this page/)).toBeNull();
  });

  it('merges a successful resync snapshot into the cache', async () => {
    const dto = makeTrackingDto();
    const { api, streams } = createFakeApi({ 'JT-1004': dto });
    const { queryClient } = renderApp('/track/JT-1004', api);
    await screen.findByRole('heading', { level: 1, name: /^(Arriving|Your driver)/ });
    await waitFor(() => expect(streams).toHaveLength(1));

    vi.mocked(api.getTracking).mockResolvedValueOnce(
      toPublicTracking({ ...dto, eta_end: '2026-11-29T01:00:00Z' }),
    );
    await act(async () => streams[0]!.onOpen());
    await waitFor(() =>
      expect(
        queryClient.getQueryData<{ eta: { end: string } }>(['tracking', 'JT-1004'])?.eta.end,
      ).toBe('2026-11-29T01:00:00Z'),
    );
  });
});
