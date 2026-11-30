import { useId, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { FROM_LOOKUP } from '../../app/navigation';
import { PageShell } from '../../app/PageShell';
import { appConfig } from '../../config';
import { parseTrackingCode } from '../../domain/trackingCode';
import { useI18n } from '../../i18n/I18nProvider';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { DemoTrackingList } from './DemoTrackingList';
import styles from './LookupPage.module.css';
import { TrackingCodeField } from './TrackingCodeField';

export function LookupPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [value, setValue] = useState(params.get('code') ?? '');
  const [error, setError] = useState<'EMPTY' | 'INVALID_FORMAT' | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  function open(code: string) {
    navigate(`/track/${code}`, { state: FROM_LOOKUP });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    // Validate locally first: no request for something that can't be a tracking code.
    const result = parseTrackingCode(value);
    if (!result.ok) {
      setError(result.reason);
      inputRef.current?.focus();
      return;
    }
    open(result.code);
  }

  return (
    <PageShell>
      <div className={styles.layout}>
        <Card>
          <h1 className={styles.title}>{t('lookup.title')}</h1>
          <p className={styles.intro}>{t('lookup.intro')}</p>
          <form className={styles.form} onSubmit={submit} noValidate>
            <label htmlFor={inputId} className={styles.label}>
              {t('lookup.label')}
            </label>
            <TrackingCodeField
              id={inputId}
              inputRef={inputRef}
              value={value}
              onChange={(next) => {
                setValue(next);
                if (error) setError(null);
              }}
              onPick={(code) => {
                setValue(code);
                open(code);
              }}
              invalid={error !== null}
              describedBy={error ? `${errorId} ${hintId}` : hintId}
            />
            <p id={hintId} className={styles.hint}>
              {t('lookup.hint')}
            </p>
            {error && (
              <p id={errorId} className={styles.error} role="alert">
                {t(`lookup.error.${error}`)}
              </p>
            )}
            <Button type="submit" block>
              {t('lookup.submit')}
            </Button>
          </form>
        </Card>

        {appConfig.showDemoCodes && <DemoTrackingList />}
      </div>
    </PageShell>
  );
}
