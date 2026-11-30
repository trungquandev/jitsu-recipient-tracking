import { useId, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { FROM_LOOKUP } from '../../app/navigation';
import { PageShell } from '../../app/PageShell';
import { appConfig } from '../../config';
import { parseTrackingCode } from '../../domain/trackingCode';
import { useI18n } from '../../i18n/I18nProvider';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { DEMO_TRACKINGS } from './demoTrackings';
import styles from './LookupPage.module.css';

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

  function submit(event: FormEvent) {
    event.preventDefault();
    // Validate locally first: no request for something that can't be a tracking code.
    const result = parseTrackingCode(value);
    if (!result.ok) {
      setError(result.reason);
      inputRef.current?.focus();
      return;
    }
    navigate(`/track/${result.code}`, { state: FROM_LOOKUP });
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
            <input
              ref={inputRef}
              id={inputId}
              className={`control ${styles.input}`}
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                if (error) setError(null);
              }}
              placeholder="JT-1004"
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              aria-invalid={error !== null}
              aria-describedby={error ? `${errorId} ${hintId}` : hintId}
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

        {appConfig.showDemoCodes && (
          <Card title={t('lookup.demoCodes')} headingLevel={2}>
            <p className={styles.demoNote}>Mock API sample data · postal code in brackets</p>
            <ul className={styles.demoList}>
              {DEMO_TRACKINGS.map((demo) => (
                <li key={demo.code}>
                  <Link to={`/track/${demo.code}`} state={FROM_LOOKUP}>
                    {demo.code}
                  </Link>{' '}
                  ({demo.postalCode}) · {demo.label}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </PageShell>
  );
}
