import { describe, expect, it } from 'vitest';
import { formatDeliveryWindow } from '../domain/datetime';
import { createI18n } from './I18nProvider';
import { en } from './en';
import { vi } from './vi';

describe('i18n', () => {
  it('has the same placeholders in every language', () => {
    const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(placeholders(vi[key]), key).toEqual(placeholders(en[key]));
    }
  });

  it('interpolates and picks plural forms', () => {
    const t = createI18n('en');
    expect(t.t('headline.driverOnTheWay', { name: 'Dana' })).toBe('Your driver Dana is on the way');
    expect(t.plural('reschedule.left', 1)).toBe('You can reschedule 1 more time.');
    expect(t.plural('reschedule.left', 2)).toBe('You can reschedule 2 more times.');
    expect(createI18n('vi').plural('reschedule.left', 1)).toBe('Bạn còn 1 lần dời lịch.');
  });

  it('formats dates and times in the language, not just the words', () => {
    const ctx = { now: Date.parse('2026-11-28T00:00:00Z'), timeZone: 'Asia/Ho_Chi_Minh' };
    const window = ['2026-11-28T07:00:00Z', '2026-11-28T09:00:00Z'] as const;
    expect(
      formatDeliveryWindow(...window, { ...ctx, locale: createI18n('en').intlLocale }),
    ).toMatch(/^Today, 2:00\s–\s4:00\sPM$/);
    expect(formatDeliveryWindow(...window, { ...ctx, locale: createI18n('vi').intlLocale })).toBe(
      'Hôm nay, 14:00–16:00',
    );
  });
});
