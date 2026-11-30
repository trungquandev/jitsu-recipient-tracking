import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createFakeApi } from '../../test/fakeApi';
import { makeTrackingDto } from '../../test/fixtures';
import { renderApp } from '../../test/renderApp';

describe('LookupPage', () => {
  it('rejects a malformed code without calling the API', async () => {
    const { api } = createFakeApi({});
    renderApp('/', api);
    await userEvent.type(screen.getByLabelText('Tracking code'), 'JT1004');
    await userEvent.click(screen.getByRole('button', { name: 'Track package' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tracking codes start with “JT-”');
    expect(screen.getByLabelText('Tracking code')).toHaveFocus();
    expect(api.getTracking).not.toHaveBeenCalled();
  });

  it('accepts lower case and opens the canonical URL', async () => {
    const { api } = createFakeApi({ 'JT-1004': makeTrackingDto() });
    const { router } = renderApp('/', api);
    await userEvent.type(screen.getByLabelText('Tracking code'), ' jt-1004 ');
    await userEvent.click(screen.getByRole('button', { name: 'Track package' }));
    expect(router.state.location.pathname).toBe('/track/JT-1004');
  });
});
