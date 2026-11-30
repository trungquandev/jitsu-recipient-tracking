import { useId, useState, type KeyboardEvent, type Ref } from 'react';
import { appConfig } from '../../config';
import { useI18n } from '../../i18n/I18nProvider';
import { Spinner } from '../../ui/Spinner';
import { StatusBadge } from '../tracking/StatusBadge';
import type { DemoTracking } from './demoTrackings';
import styles from './LookupPage.module.css';
import { useTrackingSuggestions } from './suggestions';

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onPick: (code: string) => void;
  invalid: boolean;
  describedBy: string;
  inputRef: Ref<HTMLInputElement>;
}

/**
 * Tracking code input with suggestions, following the WAI-ARIA combobox pattern (list
 * autocomplete): focus stays in the input, ↑/↓ move through the suggestions
 * (aria-activedescendant), Enter picks the highlighted one or submits what was typed, Escape
 * closes the list. The number of results is announced once they are in.
 */
export function TrackingCodeField({
  id,
  value,
  onChange,
  onPick,
  invalid,
  describedBy,
  inputRef,
}: Props) {
  const { t, plural, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const {
    active: hasQuery,
    loading,
    suggestions,
    settled,
  } = useTrackingSuggestions(value, appConfig.showDemoCodes);
  const listId = useId();
  const optionId = (index: number) => `${listId}-${index}`;
  const showPopup = open && hasQuery;
  const activeIndex = active < suggestions.length ? active : -1;

  function pick(demo: DemoTracking) {
    setOpen(false);
    onPick(demo.code);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const count = suggestions.length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!hasQuery) return;
      event.preventDefault();
      setOpen(true);
      if (count === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) => {
        const from = current < count ? current : -1;
        return from === -1 ? (step === 1 ? 0 : count - 1) : (from + step + count) % count;
      });
    } else if (event.key === 'Enter') {
      if (showPopup && activeIndex >= 0) {
        event.preventDefault();
        pick(suggestions[activeIndex]!);
      } else {
        // The form submits what was typed: close the list so it cannot cover the result.
        setOpen(false);
      }
    } else if (event.key === 'Escape' && showPopup) {
      event.preventDefault();
      setOpen(false);
    }
  }

  const announcement = settled
    ? suggestions.length > 0
      ? plural('lookup.suggestions.count', suggestions.length)
      : t('lookup.suggestions.empty')
    : '';

  return (
    <div className={styles.combo}>
      <input
        ref={inputRef}
        id={id}
        className={`control ${styles.input}`}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        // Opens on typing or ↓, not on focus: after an invalid submit the field is focused
        // again, and the list must not cover the error message.
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        placeholder="JT-1004"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        {...(appConfig.showDemoCodes
          ? {
              role: 'combobox',
              'aria-autocomplete': 'list' as const,
              'aria-expanded': showPopup && suggestions.length > 0,
              'aria-controls': showPopup && suggestions.length > 0 ? listId : undefined,
              'aria-activedescendant':
                showPopup && activeIndex >= 0 ? optionId(activeIndex) : undefined,
            }
          : {})}
        aria-invalid={invalid}
        aria-describedby={describedBy}
      />
      {/* Only while the list is open: after Escape, a submit or a blur nothing is pending for the user. */}
      {loading && showPopup && (
        <span className={styles.inputSpinner} aria-hidden="true">
          <Spinner />
        </span>
      )}

      {showPopup && (loading || suggestions.length > 0 || settled) && (
        <div className={styles.popup}>
          {suggestions.length > 0 && (
            <ul
              id={listId}
              role="listbox"
              aria-label={t('lookup.suggestions.label')}
              className={styles.options}
            >
              {suggestions.map((demo, index) => (
                // Keyboard is handled by the input (aria-activedescendant pattern).
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events
                <li
                  key={demo.code}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={[styles.option, index === activeIndex && styles.optionActive]
                    .filter(Boolean)
                    .join(' ')}
                  onMouseDown={(event) => event.preventDefault()} // keep focus in the input
                  onMouseMove={() => setActive(index)}
                  onClick={() => pick(demo)}
                >
                  <span className={styles.optionTop}>
                    <span className={styles.optionCode}>
                      <Highlighted code={demo.code} query={value} />
                    </span>
                    <StatusBadge status={demo.status} />
                  </span>
                  <span className={styles.optionNote}>{demo.note[locale]}</span>
                </li>
              ))}
            </ul>
          )}
          {loading && suggestions.length === 0 && (
            <p className={styles.popupStatus}>
              <Spinner /> {t('lookup.suggestions.loading')}
            </p>
          )}
          {settled && suggestions.length === 0 && (
            <p className={styles.popupStatus}>{t('lookup.suggestions.empty')}</p>
          )}
        </div>
      )}
      <span className="visually-hidden" role="status">
        {showPopup ? announcement : ''}
      </span>
    </div>
  );
}

/** Bolds the part of the code that matches what was typed, ignoring dashes and case. */
function Highlighted({ code, query }: { code: string; query: string }) {
  const compactQuery = query.toUpperCase().replace(/[\s-]/g, '');
  const positions = [...code].flatMap((char, index) => (char === '-' ? [] : [index]));
  const compactCode = positions.map((index) => code[index]).join('');
  const start = compactQuery ? compactCode.indexOf(compactQuery) : -1;
  if (start === -1) return <>{code}</>;
  const from = positions[start]!;
  const to = positions[start + compactQuery.length - 1]! + 1;
  return (
    <>
      {code.slice(0, from)}
      <mark className={styles.mark}>{code.slice(from, to)}</mark>
      {code.slice(to)}
    </>
  );
}
