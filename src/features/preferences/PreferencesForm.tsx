import { useMutation } from '@tanstack/react-query';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useTrackingApi } from '../../data/ApiContext';
import { useApplyProtectedResult } from '../../data/useApplyProtectedResult';
import { MAX_INSTRUCTIONS_LENGTH } from '../../domain/policy';
import { SAFE_PLACES, type Preferences, type SafePlace } from '../../domain/tracking';
import { en, type MessageKey } from '../../i18n/en';
import { useI18n } from '../../i18n/I18nProvider';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { useDebouncedValue } from '../../ui/useDebouncedValue';
import styles from '../self-service/SelfService.module.css';
import type { ProtectedOutcome } from '../verification/protectedAction';
import { useProtectedAction } from '../verification/VerificationProvider';
import { instructionsLength, instructionsRemaining } from './instructions';

const FORM_FIELDS = ['instructions', 'safe_place', 'leave_with_neighbor'];
type FieldErrors = Partial<Record<'instructions' | 'safe_place' | 'leave_with_neighbor', string>>;

function validationMessage(code: string): MessageKey {
  const key = `validation.${code}`;
  return key in en ? (key as MessageKey) : 'validation.generic';
}

/**
 * Edit form. Its state lives here and nowhere else, so if the token expires on submit the
 * protected flow can ask for the postal code and retry without the recipient retyping anything.
 */
export function PreferencesForm({
  code,
  initial,
  onSaved,
  onCancel,
  onOutcome,
}: {
  code: string;
  initial: Preferences;
  onSaved: () => void;
  onCancel: () => void;
  /** Non-field outcomes (locked, failed) are shown by the parent, which outlives the form. */
  onOutcome: (outcome: ProtectedOutcome<unknown>) => void;
}) {
  const { t } = useI18n();
  const api = useTrackingApi();
  const run = useProtectedAction();
  const applyResult = useApplyProtectedResult(code);
  const [instructions, setInstructions] = useState(initial.instructions);
  const [safePlace, setSafePlace] = useState<SafePlace>(initial.safePlace);
  const [leaveWithNeighbor, setLeaveWithNeighbor] = useState(initial.leaveWithNeighbor);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState(false);
  const instructionsRef = useRef<HTMLTextAreaElement>(null);
  const safePlaceRef = useRef<HTMLSelectElement>(null);
  const ids = {
    instructions: useId(),
    hint: useId(),
    counter: useId(),
    error: useId(),
    safePlace: useId(),
  };

  const remaining = instructionsRemaining(instructions);
  const over = remaining < 0;
  // Screen readers hear the count only near the limit, and not on every keystroke.
  const counterAnnouncement = useDebouncedValue(
    remaining <= 20
      ? over
        ? t('preferences.over', { count: -remaining })
        : t('preferences.remaining', { count: remaining })
      : '',
    700,
  );

  const save = useMutation({
    mutationFn: (patch: Partial<Preferences>) =>
      run('editPreferences', (token) => api.updatePreferences(code, token, patch)),
    onSuccess: async (outcome) => {
      if (outcome.status === 'success') {
        await applyResult(outcome.data);
        onSaved();
      } else if (outcome.status === 'invalid') {
        const fields = outcome.fields as FieldErrors;
        setErrors(fields);
        // Errors on fields this form does not show still need a visible message.
        setFormError(!Object.keys(fields).some((f) => FORM_FIELDS.includes(f)));
        if (fields.instructions) instructionsRef.current?.focus();
        else if (fields.safe_place) safePlaceRef.current?.focus();
      } else if (outcome.status !== 'cancelled') {
        onOutcome(outcome);
      }
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (save.isPending) return;
    if (over) {
      setErrors({ instructions: 'TOO_LONG' });
      instructionsRef.current?.focus();
      return;
    }
    const patch: Partial<Preferences> = {};
    if (instructions.trim() !== initial.instructions) patch.instructions = instructions.trim();
    if (safePlace !== initial.safePlace) patch.safePlace = safePlace;
    if (leaveWithNeighbor !== initial.leaveWithNeighbor)
      patch.leaveWithNeighbor = leaveWithNeighbor;
    if (Object.keys(patch).length === 0) {
      onCancel();
      return;
    }
    setErrors({});
    setFormError(false);
    save.mutate(patch);
  }

  const instructionsError = errors.instructions
    ? errors.instructions === 'TOO_LONG'
      ? t('preferences.tooLong', { max: MAX_INSTRUCTIONS_LENGTH })
      : t(validationMessage(errors.instructions))
    : null;

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className={styles.field}>
        <label htmlFor={ids.instructions} className={styles.label}>
          {t('preferences.instructions')}
        </label>
        <p id={ids.hint} className={styles.hint}>
          {t('preferences.instructionsHint')}
        </p>
        <textarea
          ref={instructionsRef}
          id={ids.instructions}
          className={`control ${styles.textarea}`}
          value={instructions}
          onChange={(event) => {
            setInstructions(event.target.value);
            if (errors.instructions) setErrors(({ instructions: _, ...rest }) => rest);
          }}
          rows={3}
          aria-invalid={over || !!errors.instructions}
          aria-describedby={[ids.hint, ids.counter, instructionsError && ids.error]
            .filter(Boolean)
            .join(' ')}
        />
        <div className={styles.counterRow}>
          <span id={ids.counter} className={over ? styles.counterOver : undefined}>
            {t('preferences.counter', {
              count: instructionsLength(instructions),
              max: MAX_INSTRUCTIONS_LENGTH,
            })}
            <span className="visually-hidden">
              {' '}
              {over
                ? t('preferences.over', { count: -remaining })
                : t('preferences.remaining', { count: remaining })}
            </span>
          </span>
        </div>
        <span className="visually-hidden" aria-live="polite">
          {counterAnnouncement}
        </span>
        {instructionsError && (
          <p id={ids.error} className={styles.fieldError}>
            {instructionsError}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor={ids.safePlace} className={styles.label}>
          {t('preferences.safePlace')}
        </label>
        <select
          ref={safePlaceRef}
          id={ids.safePlace}
          className="control"
          value={safePlace}
          onChange={(event) => setSafePlace(event.target.value as SafePlace)}
          aria-invalid={!!errors.safe_place}
        >
          {SAFE_PLACES.map((place) => (
            <option key={place} value={place}>
              {t(`preferences.safePlace.${place}`)}
            </option>
          ))}
        </select>
        {errors.safe_place && (
          <p className={styles.fieldError}>{t(validationMessage(errors.safe_place))}</p>
        )}
      </div>

      <label className={styles.checkbox}>
        <input
          type="checkbox"
          checked={leaveWithNeighbor}
          onChange={(event) => setLeaveWithNeighbor(event.target.checked)}
        />
        {t('preferences.leaveWithNeighbor')}
      </label>

      {formError && (
        <Alert tone="error" live="assertive">
          {t('validation.generic')}
        </Alert>
      )}

      <div className={styles.actions}>
        <Button type="submit" loading={save.isPending}>
          {save.isPending ? t('preferences.saving') : t('preferences.save')}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={save.isPending}>
          {t('action.cancel')}
        </Button>
      </div>
    </form>
  );
}
