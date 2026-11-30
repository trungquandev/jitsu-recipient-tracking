import { useMutation } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { isApiError } from '../../api/errors';
import { useTrackingApi } from '../../data/ApiContext';
import { verificationStore } from '../../data/verificationStore';
import type { ProtectedAction } from '../../domain/policy';
import { useI18n } from '../../i18n/I18nProvider';
import { Button } from '../../ui/Button';
import type { VerificationReason } from './protectedAction';
import styles from './Verification.module.css';

type VerifyError = 'empty' | 'wrong' | 'server' | 'network';

/**
 * Postal-code check in a native modal <dialog>: showModal() gives us a focus trap, Escape to
 * close and an inert background for free. Focus is returned to the element that opened it.
 */
export function VerifyDialog({
  code,
  action,
  reason,
  onVerified,
  onCancel,
}: {
  code: string;
  action: ProtectedAction;
  reason: VerificationReason;
  onVerified: (token: string) => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const api = useTrackingApi();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [postalCode, setPostalCode] = useState('');
  const [error, setError] = useState<VerifyError | null>(null);
  const titleId = useId();
  const textId = useId();
  const errorId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement as HTMLElement | null;
    if (dialog && !dialog.open) dialog.showModal();
    inputRef.current?.focus();
    return () => {
      dialog?.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  // Result callbacks are passed to mutate() rather than useMutation(): TanStack only calls
  // those while the component is mounted, so cancelling mid-request ignores the answer
  // (the recipient is not silently verified after saying "Cancel").
  const verify = useMutation({
    mutationFn: (value: string) => api.verify(code, value),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (verify.isPending) return;
    if (postalCode.trim() === '') {
      setError('empty');
      inputRef.current?.focus();
      return;
    }
    setError(null);
    verify.mutate(postalCode.trim(), {
      onSuccess: (verification) => {
        verificationStore.set(code, verification);
        onVerified(verification.token);
      },
      onError: (err) => {
        const kind = isApiError(err) ? err.kind : 'unknown';
        setError(
          kind === 'unauthorized'
            ? 'wrong'
            : kind === 'network' || kind === 'timeout'
              ? 'network'
              : 'server',
        );
        inputRef.current?.select();
      },
    });
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={textId}
      onCancel={(event) => {
        // Escape: let React own the lifecycle instead of the browser closing it.
        event.preventDefault();
        onCancel();
      }}
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        <h2 id={titleId} className={styles.title}>
          {t('verify.title')}
        </h2>
        <p id={textId} className={styles.text}>
          {reason === 'expired' ? t('verify.expired') : t(`verify.purpose.${action}`)}
        </p>
        <div className={styles.field}>
          <label htmlFor={`${titleId}-postal`} className={styles.label}>
            {t('verify.postalCode')}
          </label>
          <input
            ref={inputRef}
            id={`${titleId}-postal`}
            className={`control ${styles.input}`}
            value={postalCode}
            onChange={(event) => {
              setPostalCode(event.target.value);
              if (error) setError(null);
            }}
            autoComplete="postal-code"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={12}
            enterKeyHint="done"
            aria-invalid={error === 'empty' || error === 'wrong'}
            aria-describedby={error ? errorId : undefined}
          />
          {error && (
            <p id={errorId} role="alert" className={styles.error}>
              {t(`verify.error.${error}`)}
            </p>
          )}
        </div>
        <div className={styles.actions}>
          <Button variant="secondary" onClick={onCancel}>
            {t('action.cancel')}
          </Button>
          <Button type="submit" loading={verify.isPending}>
            {verify.isPending ? t('verify.submitting') : t('verify.submit')}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
