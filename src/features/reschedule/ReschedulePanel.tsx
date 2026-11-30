import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useTrackingApi } from '../../data/ApiContext';
import { trackingKeys } from '../../data/trackingQueries';
import { useApplyProtectedResult } from '../../data/useApplyProtectedResult';
import { formatCalendarDate, formatDeliveryWindow } from '../../domain/datetime';
import { reschedulesLeft, type ActionAvailability } from '../../domain/policy';
import type { Tracking } from '../../domain/tracking';
import { useI18n } from '../../i18n/I18nProvider';
import { useDateContext } from '../../i18n/useDateContext';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { ActionOutcomeMessage } from '../self-service/ActionError';
import { LockedNotice } from '../self-service/LockedNotice';
import styles from '../self-service/SelfService.module.css';
import type { ProtectedOutcome } from '../verification/protectedAction';
import { useProtectedAction } from '../verification/VerificationProvider';

type Step = 'idle' | 'pick' | 'confirm';

/**
 * Pick → confirm → submit. Verification happens at the moment of commitment (confirm), via the
 * shared protected flow. Rescheduling is never retried automatically: it is not idempotent and
 * each one uses up one of the recipient's two reschedules.
 */
export function ReschedulePanel({
  tracking,
  availability,
}: {
  tracking: Tracking;
  availability: ActionAvailability;
}) {
  const { t, plural } = useI18n();
  const ctx = useDateContext();
  const api = useTrackingApi();
  const queryClient = useQueryClient();
  const run = useProtectedAction();
  const applyResult = useApplyProtectedResult(tracking.code);
  const [step, setStep] = useState<Step>('idle');
  const [date, setDate] = useState<string | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const [notice, setNotice] = useState<ProtectedOutcome<unknown> | undefined>();
  const [doneWindow, setDoneWindow] = useState<string | null>(null);
  const focusRef = useRef<HTMLElement | null>(null);
  const legendId = useId();

  useEffect(() => {
    focusRef.current?.focus();
  }, [step]);

  const submit = useMutation({
    mutationFn: (newDate: string) =>
      run('reschedule', (token) => api.reschedule(tracking.code, token, newDate)),
    onSuccess: async (outcome) => {
      switch (outcome.status) {
        case 'success':
          await applyResult(outcome.data);
          setDoneWindow(
            formatDeliveryWindow(
              outcome.data.tracking.eta.start,
              outcome.data.tracking.eta.end,
              ctx,
            ),
          );
          setStep('idle');
          setDate(null);
          break;
        case 'invalid':
          // Typically the day was taken meanwhile: refresh the list and let them pick again.
          void queryClient.invalidateQueries({ queryKey: trackingKeys.detail(tracking.code) });
          setPickError(
            outcome.fields.date === 'DATE_NOT_AVAILABLE'
              ? t('validation.DATE_NOT_AVAILABLE')
              : t('validation.INVALID_DATE'),
          );
          setStep('pick');
          break;
        case 'cancelled':
          break;
        default:
          setNotice(outcome);
          if (outcome.status === 'locked') setStep('idle');
      }
    },
  });

  const left = reschedulesLeft(tracking);
  const currentWindow = formatDeliveryWindow(tracking.eta.start, tracking.eta.end, ctx);

  function continueToConfirm(event: FormEvent) {
    event.preventDefault();
    if (!date || !tracking.availableDates.includes(date)) {
      setPickError(t('reschedule.pickOne'));
      return;
    }
    setPickError(null);
    setStep('confirm');
  }

  return (
    <section className={styles.panel} aria-labelledby="reschedule-title">
      <h3 id="reschedule-title" className={styles.panelTitle}>
        {t('reschedule.title')}
      </h3>
      {doneWindow && (
        <Alert tone="success" live="polite">
          {t('reschedule.done', { window: doneWindow })}
        </Alert>
      )}
      <ActionOutcomeMessage outcome={notice} action="reschedule" sender={tracking.senderName} />

      {availability.state === 'locked' ? (
        !notice && (
          <LockedNotice
            action="reschedule"
            reason={availability.reason}
            sender={tracking.senderName}
          />
        )
      ) : step === 'idle' ? (
        <>
          {tracking.status !== 'FAILED_ATTEMPT' && (
            <p className={styles.muted}>{t('reschedule.current', { window: currentWindow })}</p>
          )}
          <p className={styles.muted}>{plural('reschedule.left', left)}</p>
          <div className={styles.actions}>
            <Button
              variant="secondary"
              onClick={() => {
                setNotice(undefined);
                setDoneWindow(null);
                setStep('pick');
              }}
            >
              {t('reschedule.start')}
            </Button>
          </div>
        </>
      ) : step === 'pick' ? (
        <form className={styles.form} onSubmit={continueToConfirm} noValidate>
          <fieldset
            className={styles.field}
            aria-describedby={pickError ? `${legendId}-error` : undefined}
          >
            <legend
              id={legendId}
              className={styles.legend}
              tabIndex={-1}
              ref={(el) => void (focusRef.current = el)}
            >
              {t('reschedule.legend')}
            </legend>
            <div className={styles.options}>
              {tracking.availableDates.map((value) => {
                const formatted = formatCalendarDate(value, ctx);
                return (
                  <label key={value} className={styles.option}>
                    <input
                      type="radio"
                      name="reschedule-date"
                      value={value}
                      checked={date === value}
                      onChange={() => {
                        setDate(value);
                        setPickError(null);
                      }}
                    />
                    <span className={styles.optionText}>
                      <span className={styles.optionMain}>{formatted.label}</span>
                      {formatted.relative && (
                        // Second line; the hidden comma keeps the two apart in the radio's name.
                        <span className={styles.optionSub}>
                          <span className="visually-hidden">, </span>
                          {formatted.relative}
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
            {pickError && (
              <p id={`${legendId}-error`} className={styles.fieldError} role="alert">
                {pickError}
              </p>
            )}
          </fieldset>
          <div className={styles.actions}>
            <Button type="submit">{t('reschedule.continue')}</Button>
            <Button variant="secondary" onClick={() => setStep('idle')}>
              {t('action.cancel')}
            </Button>
          </div>
        </form>
      ) : (
        <div className={styles.form}>
          <p className={styles.optionMain} tabIndex={-1} ref={(el) => void (focusRef.current = el)}>
            {t('reschedule.confirmTitle', { date: formatCalendarDate(date!, ctx).label })}
          </p>
          <p className={styles.muted}>{plural('reschedule.confirmNote', left - 1)}</p>
          <div className={styles.actions}>
            <Button onClick={() => submit.mutate(date!)} loading={submit.isPending}>
              {submit.isPending ? t('reschedule.submitting') : t('reschedule.confirm')}
            </Button>
            <Button variant="secondary" onClick={() => setStep('pick')} disabled={submit.isPending}>
              {t('reschedule.back')}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
