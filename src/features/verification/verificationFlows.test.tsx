import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Verification } from '../../api/trackingApi';
import { verificationStore } from '../../data/verificationStore';
import { createFakeApi } from '../../test/fakeApi';
import { makeEventDto, makeTrackingDto, SECRET_POD } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';

async function verifyWith(postalCode: string) {
  const input = await screen.findByLabelText('Postal code');
  await userEvent.clear(input);
  await userEvent.type(input, postalCode);
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
}

// The fixtures are dated 2026-11-28: pin the clock so wording ("today", "running late")
// does not depend on when the tests run. Only Date is faked; timers stay real.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-28T20:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('editing preferences across a token expiry', () => {
  it('keeps the form and what was typed when the token is dropped', async () => {
    const atWarehouse = makeTrackingDto({ status: 'AT_WAREHOUSE', driver: null });
    const { api } = createFakeApi(
      { 'JT-1004': atWarehouse },
      { postalCodes: { 'JT-1004': '94107' } },
    );
    renderApp('/track/JT-1004', api);

    await userEvent.click(await screen.findByRole('button', { name: 'View or change' }));
    await verifyWith('94107');
    const textarea = await screen.findByLabelText('Instructions for the driver');
    expect(textarea).toHaveValue('Gate code 4321');
    await userEvent.clear(textarea);
    await userEvent.type(textarea, 'Behind the blue gate');

    // The token expires (or a 401 clears it): private data leaves the cache…
    act(() => verificationStore.clear('JT-1004'));

    // …but the form the recipient is typing in stays, with their text.
    expect(screen.getByLabelText('Instructions for the driver')).toHaveValue(
      'Behind the blue gate',
    );
  });
});

describe('cancelling verification while it is being checked', () => {
  it('ignores the late answer and does not break the next verification', async () => {
    const delivered = makeTrackingDto({
      status: 'DELIVERED',
      proof_of_delivery: SECRET_POD,
      events: [makeEventDto({ id: 'd', type: 'DELIVERED', timestamp: SECRET_POD.delivered_at })],
    });
    const { api } = createFakeApi(
      { 'JT-1004': delivered },
      { postalCodes: { 'JT-1004': '94107' } },
    );
    let answerFirst: (v: Verification) => void = () => {};
    vi.mocked(api.verify).mockImplementationOnce(
      () => new Promise<Verification>((resolve) => (answerFirst = resolve)),
    );
    renderApp('/track/JT-1004', api);

    await userEvent.click(await screen.findByRole('button', { name: 'View delivery photo' }));
    await verifyWith('94107'); // stays pending
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await userEvent.click(screen.getByRole('button', { name: 'View delivery photo' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    // The first, cancelled check answers now: it must neither verify nor close dialog #2.
    await act(async () => answerFirst({ token: 'token-JT-1004', expiresAt: Date.now() + 60_000 }));
    expect(verificationStore.getToken('JT-1004')).toBeNull();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await verifyWith('94107');
    expect(await screen.findByRole('img', { name: /Photo taken by the driver/ })).toBeVisible();
  });
});
