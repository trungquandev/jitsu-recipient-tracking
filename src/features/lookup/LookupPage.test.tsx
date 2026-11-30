import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createFakeApi } from '../../test/fakeApi';
import { makeTrackingDto } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';
import { matchDemoTrackings } from './suggestions';

describe('LookupPage', () => {
  it('rejects a malformed code without calling the API', async () => {
    const { api } = createFakeApi({});
    renderApp('/', api);
    await userEvent.type(screen.getByRole('combobox', { name: 'Tracking code' }), 'JT1004');
    await userEvent.click(screen.getByRole('button', { name: 'Track package' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tracking codes start with “JT-”');
    expect(screen.getByRole('combobox', { name: 'Tracking code' })).toHaveFocus();
    expect(api.getTracking).not.toHaveBeenCalled();
  });

  it('accepts lower case and opens the canonical URL', async () => {
    const { api } = createFakeApi({ 'JT-1004': makeTrackingDto() });
    const { router } = renderApp('/', api);
    await userEvent.type(screen.getByRole('combobox', { name: 'Tracking code' }), ' jt-1004 ');
    await userEvent.click(screen.getByRole('button', { name: 'Track package' }));
    expect(router.state.location.pathname).toBe('/track/JT-1004');
  });

  it('suggests demo codes after a debounce, and picks one with the keyboard', async () => {
    const { api } = createFakeApi({ 'JT-1004': makeTrackingDto() });
    const { router } = renderApp('/', api);
    const input = screen.getByRole('combobox', { name: 'Tracking code' });
    await userEvent.type(input, '1004');

    const option = await screen.findByRole('option', {}, { timeout: 3000 });
    expect(option).toHaveTextContent('JT-1004');
    expect(input).toHaveAttribute('aria-expanded', 'true');

    await userEvent.keyboard('{ArrowDown}');
    expect(input).toHaveAttribute('aria-activedescendant', option.id);
    await userEvent.keyboard('{Enter}');
    expect(router.state.location.pathname).toBe('/track/JT-1004');
  });

  it('does not cover the error message with suggestions after an invalid submit', async () => {
    const { api } = createFakeApi({});
    renderApp('/', api);
    const input = screen.getByRole('combobox', { name: 'Tracking code' });
    await userEvent.type(input, 'JT1004');
    await screen.findByRole('option', {}, { timeout: 3000 });
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Track package' }));

    expect(await screen.findByRole('alert')).toBeVisible();
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('option')).toBeNull();
  });

  it('closes the suggestions when Enter submits an invalid code', async () => {
    const { api } = createFakeApi({});
    renderApp('/', api);
    const input = screen.getByRole('combobox', { name: 'Tracking code' });
    await userEvent.type(input, 'JT1004');
    await screen.findByRole('option', {}, { timeout: 3000 });
    await userEvent.keyboard('{Enter}');

    expect(await screen.findByRole('alert')).toBeVisible();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('option')).toBeNull();
  });

  it('says so when nothing matches, and Escape closes the list', async () => {
    const { api } = createFakeApi({});
    renderApp('/', api);
    const input = screen.getByRole('combobox', { name: 'Tracking code' });
    await userEvent.type(input, 'zzz');
    expect(
      await screen.findByText('No matching demo tracking.', { selector: 'p' }, { timeout: 3000 }),
    ).toBeVisible();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText('No matching demo tracking.', { selector: 'p' })).toBeNull();
  });
});

describe('matchDemoTrackings', () => {
  it.each([
    ['1004', ['JT-1004']],
    ['jt-100', ['JT-1001', 'JT-1002', 'JT-1003', 'JT-1004', 'JT-1005', 'JT-1006']],
    ['jt1009', ['JT-1009']],
    ['photo', ['JT-1005']],
    ['light brand', ['JT-1001']],
    ['jt 1009', ['JT-1009']],
    ['', []],
  ])('%j → %j', (query, codes) => {
    expect(matchDemoTrackings(query).map((d) => d.code)).toEqual(codes);
  });
});
