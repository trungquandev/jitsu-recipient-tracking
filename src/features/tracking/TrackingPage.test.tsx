import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/errors';
import { createFakeApi } from '../../test/fakeApi';
import { makeEventDto, makeTrackingDto, SECRET_POD } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';

// The fixtures are dated 2026-11-28: pin the clock so wording ("today", "running late")
// does not depend on when the tests run. Only Date is faked; timers stay real.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-28T20:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('TrackingPage states', () => {
  it('redirects a lower-case URL to the canonical one', async () => {
    const { api } = createFakeApi({ 'JT-1004': makeTrackingDto() });
    const { router } = renderApp('/track/jt-1004', api);
    await waitFor(() => expect(router.state.location.pathname).toBe('/track/JT-1004'));
  });

  it('explains an invalid code without calling the API', () => {
    const { api } = createFakeApi({});
    renderApp('/track/hello', api);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('isn’t a tracking code');
    expect(api.getTracking).not.toHaveBeenCalled();
  });

  it('shows "not found" for 404 and does not retry it', async () => {
    const { api } = createFakeApi({});
    renderApp('/track/JT-9999', api);
    expect(await screen.findByRole('heading', { name: 'We can’t find JT-9999' })).toBeVisible();
    expect(api.getTracking).toHaveBeenCalledTimes(1);
  });

  it('retries 503s automatically before showing anything', async () => {
    let calls = 0;
    const { api } = createFakeApi(
      {},
      {
        getTracking: () => {
          calls += 1;
          if (calls < 3) throw new ApiError('server', 503, 'SERVICE_UNAVAILABLE');
          return makeTrackingDto({ status: 'AT_WAREHOUSE', driver: null });
        },
      },
    );
    renderApp('/track/JT-1004', api);
    expect(await screen.findByRole('heading', { level: 1, name: /^Arriving/ })).toBeVisible();
    expect(calls).toBe(3);
  });

  it('offers Retry once automatic retries are exhausted', async () => {
    let fail = true;
    const { api } = createFakeApi(
      {},
      {
        getTracking: () => {
          if (fail) throw new ApiError('server', 503, 'SERVICE_UNAVAILABLE');
          return makeTrackingDto({ status: 'AT_WAREHOUSE', driver: null });
        },
      },
    );
    renderApp('/track/JT-1004', api);
    const retry = await screen.findByRole('button', { name: 'Try again' });
    fail = false;
    await userEvent.click(retry);
    expect(await screen.findByRole('heading', { level: 1, name: /^Arriving/ })).toBeVisible();
  });
});

describe('privacy of the proof of delivery', () => {
  const delivered = makeTrackingDto({
    status: 'DELIVERED',
    proof_of_delivery: SECRET_POD,
    events: [makeEventDto({ id: 'd', type: 'DELIVERED', timestamp: SECRET_POD.delivered_at })],
  });

  it('keeps the POD out of the cache and the DOM until verified, then shows it', async () => {
    const { api } = createFakeApi(
      { 'JT-1004': delivered },
      { postalCodes: { 'JT-1004': '94107' } },
    );
    const { queryClient, container } = renderApp('/track/JT-1004', api);
    const reveal = await screen.findByRole('button', { name: 'View delivery photo' });

    const cached = JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    );
    expect(cached).not.toContain(SECRET_POD.photo_url);
    expect(cached).not.toContain(SECRET_POD.received_by);
    expect(container.innerHTML).not.toContain(SECRET_POD.photo_url);
    expect(container.querySelector('img[src*="secret"]')).toBeNull();

    await userEvent.click(reveal);
    await userEvent.type(await screen.findByLabelText('Postal code'), '00000');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText(/doesn’t match this delivery/)).toBeVisible();

    await userEvent.clear(screen.getByLabelText('Postal code'));
    await userEvent.type(screen.getByLabelText('Postal code'), '94107');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    const photo = await screen.findByRole('img', { name: /Photo taken by the driver/ });
    expect(photo).toHaveAttribute('src', SECRET_POD.photo_url);
    expect(screen.getByText(SECRET_POD.received_by)).toBeVisible();
  });

  it('never lets a POD from the stream reach the cache', async () => {
    const outForDelivery = makeTrackingDto();
    const { api, streams } = createFakeApi({ 'JT-1004': outForDelivery });
    const { queryClient } = renderApp('/track/JT-1004', api);
    await screen.findByRole('heading', { level: 1, name: /^(Arriving|Your driver)/ });
    await waitFor(() => expect(streams).toHaveLength(1));
    // Make the resync snapshot return the delivered state, as the server would.
    vi.mocked(api.getTracking).mockResolvedValue(
      (await import('../../api/mappers')).toPublicTracking({
        ...outForDelivery,
        status: 'DELIVERED',
        proof_of_delivery: SECRET_POD,
      }),
    );
    await act(async () => {
      streams[0]!.onOpen();
    });
    await act(async () => {
      streams[0]!.onStatus({
        status: 'DELIVERED',
        event: {
          id: 'evt_d',
          type: 'DELIVERED',
          timestamp: '2026-11-28T19:42:00Z',
          description: '',
          location: null,
        },
        hasProofOfDelivery: true,
      });
    });
    await screen.findByRole('heading', { name: /Delivered/ });
    expect(
      JSON.stringify(
        queryClient
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data),
      ),
    ).not.toContain(SECRET_POD.photo_url);
  });
});

describe('branding', () => {
  it('applies the client colour and does not leak it into the next tracking', async () => {
    const branded = makeTrackingDto({
      tracking_code: 'JT-1',
      sender_name: 'Red Shop',
      branding: { logo_url: 'https://cdn.example/red.svg', primary_color: '#D00000' },
      status: 'AT_WAREHOUSE',
      driver: null,
    });
    let releaseSecond: () => void = () => {};
    const { api } = createFakeApi(
      {},
      {
        getTracking: (code) =>
          code === 'JT-1'
            ? branded
            : new Promise((resolve) => {
                releaseSecond = () =>
                  resolve(makeTrackingDto({ tracking_code: 'JT-2', status: 'AT_WAREHOUSE' }));
              }),
      },
    );
    const { router, container } = renderApp('/track/JT-1', api);
    await screen.findByRole('img', { name: 'Red Shop' });
    const brandedWrapper = () => container.querySelector<HTMLElement>('[style*="--brand"]');
    expect(brandedWrapper()?.style.getPropertyValue('--brand')).toBe('#D00000');

    await act(() => router.navigate('/track/JT-2'));
    // While JT-2 loads, nothing of JT-1's brand remains.
    expect(screen.queryByRole('img', { name: 'Red Shop' })).toBeNull();
    expect(brandedWrapper()).toBeNull();

    await act(async () => releaseSecond());
    await screen.findByRole('heading', { level: 1, name: /^(Arriving|Your driver)/ });
    expect(brandedWrapper()?.style.getPropertyValue('--brand')).toBe('#0B5D3B');
  });
});

describe('back link', () => {
  const atWarehouse = makeTrackingDto({ status: 'AT_WAREHOUSE', driver: null });

  it('goes back in history when the page was opened from the start page', async () => {
    const { api } = createFakeApi({ 'JT-1004': atWarehouse });
    const { router } = renderApp('/', api);
    await userEvent.type(screen.getByLabelText('Tracking code'), 'JT-1004{Enter}');
    await screen.findByRole('heading', { level: 1, name: /^Arriving/ });
    await userEvent.click(screen.getByRole('link', { name: 'Back' }));
    expect(router.state.location.pathname).toBe('/');
    expect(router.state.historyAction).toBe('POP');
  });

  it('goes to the start page (not out of the app) when opened directly', async () => {
    const { api } = createFakeApi({ 'JT-1004': atWarehouse });
    const { router } = renderApp('/track/JT-1004', api);
    await screen.findByRole('heading', { level: 1, name: /^Arriving/ });
    await userEvent.click(screen.getByRole('link', { name: 'Back' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(router.state.historyAction).toBe('PUSH');
  });
});
