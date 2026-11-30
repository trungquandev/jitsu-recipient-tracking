import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTrackingApi } from '../../data/ApiContext';
import { privateDetailsQuery, usePrivateDetails } from '../../data/usePrivateDetails';
import type { ActionAvailability } from '../../domain/policy';
import type { Preferences, Tracking } from '../../domain/tracking';
import { useI18n } from '../../i18n/I18nProvider';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { ActionOutcomeMessage } from '../self-service/ActionError';
import { LockedNotice } from '../self-service/LockedNotice';
import styles from '../self-service/SelfService.module.css';
import type { ProtectedOutcome } from '../verification/protectedAction';
import { useProtectedAction } from '../verification/VerificationProvider';
import { PreferencesForm } from './PreferencesForm';

export function PreferencesPanel({
  tracking,
  availability,
}: {
  tracking: Tracking;
  availability: ActionAvailability;
}) {
  const { t } = useI18n();
  const api = useTrackingApi();
  const queryClient = useQueryClient();
  const run = useProtectedAction();
  const privateDetails = usePrivateDetails(tracking.code);
  // Snapshot taken when editing starts. The form renders from it, not from the private cache:
  // that cache is dropped when the token expires or is rejected, and the form (with whatever
  // the recipient typed) must survive that until they re-verify on submit.
  const [editingFrom, setEditingFrom] = useState<Preferences | null>(null);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState<ProtectedOutcome<unknown> | undefined>();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const preferences = privateDetails.data?.preferences;

  // Instructions are private: viewing them goes through the same protected flow.
  const unlock = useMutation({
    mutationFn: () =>
      run('editPreferences', (token) =>
        queryClient.fetchQuery({ ...privateDetailsQuery(api, tracking.code, token), staleTime: 0 }),
      ),
    onSuccess: (outcome) => {
      if (outcome.status === 'success') setEditingFrom(outcome.data.preferences);
      else if (outcome.status !== 'cancelled') setNotice(outcome);
    },
  });

  const startEditing = () => {
    setSaved(false);
    setNotice(undefined);
    if (preferences) setEditingFrom(preferences);
    else unlock.mutate();
  };
  const stopEditing = (wasSaved: boolean) => {
    setEditingFrom(null);
    setSaved(wasSaved);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  return (
    <section className={styles.panel} aria-labelledby="preferences-title">
      <h3 id="preferences-title" ref={headingRef} tabIndex={-1} className={styles.panelTitle}>
        {t('preferences.title')}
      </h3>
      <ActionOutcomeMessage
        outcome={notice}
        action="editPreferences"
        sender={tracking.senderName}
      />

      {availability.state === 'locked' ? (
        <>
          {!notice && (
            <LockedNotice
              action="editPreferences"
              reason={availability.reason}
              sender={tracking.senderName}
            />
          )}
          {preferences && <PreferencesSummary preferences={preferences} />}
        </>
      ) : editingFrom ? (
        <PreferencesForm
          code={tracking.code}
          initial={editingFrom}
          onSaved={() => stopEditing(true)}
          onCancel={() => stopEditing(false)}
          onOutcome={(outcome) => {
            setNotice(outcome);
            if (outcome.status === 'locked') setEditingFrom(null);
          }}
        />
      ) : (
        <>
          {saved && (
            <Alert tone="success" live="polite">
              {t('preferences.saved')}
            </Alert>
          )}
          {preferences ? (
            <PreferencesSummary preferences={preferences} />
          ) : (
            <p className={styles.muted}>{t('preferences.privateHint')}</p>
          )}
          {privateDetails.isError && <Alert tone="error">{t('preferences.loadError')}</Alert>}
          <div className={styles.actions}>
            <Button
              variant={preferences ? 'secondary' : 'primary'}
              onClick={startEditing}
              loading={unlock.isPending || (privateDetails.verified && privateDetails.isPending)}
            >
              {preferences ? t('preferences.change') : t('preferences.unlock')}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function PreferencesSummary({ preferences }: { preferences: Preferences }) {
  const { t } = useI18n();
  return (
    <dl className={styles.summary}>
      <dt>{t('preferences.instructions')}</dt>
      <dd>{preferences.instructions || t('preferences.none')}</dd>
      <dt>{t('preferences.safePlace')}</dt>
      <dd>
        {t(`preferences.safePlace.${preferences.safePlace}`)}
        {preferences.leaveWithNeighbor && ` · ${t('preferences.neighborYes')}`}
      </dd>
    </dl>
  );
}
