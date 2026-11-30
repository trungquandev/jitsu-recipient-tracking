import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { LOCALES, useI18n, type Locale } from '../../i18n/I18nProvider';
import { FlagGB, FlagVN } from './Flags';
import styles from './Header.module.css';

const LANGUAGES: Record<Locale, { name: string; flag: () => ReactNode }> = {
  en: { name: 'English', flag: () => <FlagGB /> },
  vi: { name: 'Tiếng Việt', flag: () => <FlagVN /> },
};

/**
 * Language picker with flags. A native <select> cannot show images in its options, so this is
 * a small listbox following the WAI-ARIA "select-only combobox / listbox" keyboard model:
 * Enter/Space/↓ open it, ↑↓ Home End move, Enter/Space choose, Escape or Tab close. Focus stays
 * on the list while open (aria-activedescendant) and returns to the button afterwards.
 */
export function LanguageMenu() {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(() => LOCALES.indexOf(locale));
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const id = useId();
  const optionId = (index: number) => `${id}-option-${index}`;

  useEffect(() => {
    if (open) listRef.current?.focus();
  }, [open]);

  if (LOCALES.length < 2) return null;

  function openMenu() {
    setActive(LOCALES.indexOf(locale));
    setOpen(true);
  }
  function close(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }
  function choose(index: number) {
    const next = LOCALES[index];
    if (next) setLocale(next);
    close(true);
  }

  function onButtonKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openMenu();
    }
  }

  function onListKeyDown(event: KeyboardEvent) {
    const last = LOCALES.length - 1;
    const moves: Record<string, () => number> = {
      ArrowDown: () => (active >= last ? 0 : active + 1),
      ArrowUp: () => (active <= 0 ? last : active - 1),
      Home: () => 0,
      End: () => last,
    };
    if (moves[event.key]) {
      event.preventDefault();
      setActive(moves[event.key]!());
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(active);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      close(false);
    }
  }

  const current = LANGUAGES[locale];
  return (
    <div
      ref={rootRef}
      className={styles.language}
      onBlur={(event) => {
        if (open && !rootRef.current?.contains(event.relatedTarget as Node | null)) close(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={`${styles.control} ${styles.trigger}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-label={`${t('lang.label')}: ${current.name}`}
        // WebKit does not focus buttons on click: without this, the list would blur-close on
        // mousedown and the click would reopen it.
        onMouseDown={(event) => {
          if (open) event.preventDefault();
        }}
        onClick={() => (open ? close(true) : openMenu())}
        onKeyDown={onButtonKeyDown}
      >
        <span className={styles.flag}>{current.flag()}</span>
        <span className={styles.triggerLabel} lang={locale}>
          {current.name}
        </span>
        <ChevronDown />
      </button>
      {open && (
        <ul
          ref={listRef}
          id={`${id}-list`}
          role="listbox"
          tabIndex={-1}
          aria-label={t('lang.label')}
          aria-activedescendant={optionId(active)}
          className={styles.menu}
          onKeyDown={onListKeyDown}
        >
          {LOCALES.map((l, index) => (
            // Keyboard is handled on the listbox itself (aria-activedescendant pattern).
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events
            <li
              key={l}
              id={optionId(index)}
              role="option"
              aria-selected={l === locale}
              lang={l}
              className={[styles.option, index === active && styles.optionActive]
                .filter(Boolean)
                .join(' ')}
              onMouseMove={() => setActive(index)}
              onMouseDown={(event) => event.preventDefault()} // keep focus on the list
              onClick={() => choose(index)}
            >
              <span className={styles.flag}>{LANGUAGES[l].flag()}</span>
              <span className={styles.optionLabel}>{LANGUAGES[l].name}</span>
              {l === locale && <Check />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ChevronDown() {
  return (
    <svg className={styles.chevron} viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M4 6l4 4 4-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Check() {
  return (
    <svg className={styles.check} viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3 8.5l3 3 7-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
