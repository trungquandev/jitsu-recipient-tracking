import { LOCALES, useI18n, type Locale } from '../../i18n/I18nProvider';

const NAMES: Record<string, string> = { en: 'English', vi: 'Tiếng Việt' };

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  if (LOCALES.length < 2) return null;
  return (
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.875rem' }}>
      <span className="visually-hidden">{t('lang.label')}</span>
      <select
        value={locale}
        onChange={(event) => setLocale(event.target.value as Locale)}
        style={{
          minHeight: 40,
          borderRadius: 8,
          border: '1px solid var(--border)',
          padding: '0 8px',
          background: 'var(--surface)',
        }}
      >
        {LOCALES.map((l) => (
          <option key={l} value={l} lang={l}>
            {NAMES[l] ?? l}
          </option>
        ))}
      </select>
    </label>
  );
}
