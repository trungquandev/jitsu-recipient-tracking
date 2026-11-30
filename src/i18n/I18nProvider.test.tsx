import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider, useI18n } from './I18nProvider';

function Probe() {
  const { locale, setLocale } = useI18n();
  return (
    <button type="button" onClick={() => setLocale(locale === 'en' ? 'vi' : 'en')}>
      {locale}
    </button>
  );
}

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('I18nProvider persistence', () => {
  it('does not save a language that only came from the URL (e.g. a widget with data-lang)', () => {
    localStorage.setItem('jitsu:locale', 'en');
    window.history.replaceState(null, '', '/embed.html?code=JT-1003&lang=vi');
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    expect(screen.getByRole('button')).toHaveTextContent('vi');
    expect(localStorage.getItem('jitsu:locale')).toBe('en');
  });

  it('saves an explicit choice', () => {
    render(
      <I18nProvider initialLocale="en">
        <Probe />
      </I18nProvider>,
    );
    act(() => screen.getByRole('button').click());
    expect(localStorage.getItem('jitsu:locale')).toBe('vi');
    expect(document.documentElement.lang).toBe('vi');
  });
});
