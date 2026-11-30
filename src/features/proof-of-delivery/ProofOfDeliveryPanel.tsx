import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTrackingApi } from '../../data/ApiContext';
import { privateDetailsQuery, usePrivateDetails } from '../../data/usePrivateDetails';
import { formatEventTime } from '../../domain/datetime';
import type { ActionAvailability } from '../../domain/policy';
import type { ProofOfDelivery, Tracking } from '../../domain/tracking';
import { useI18n } from '../../i18n/I18nProvider';
import { useDateContext } from '../../i18n/useDateContext';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { ActionOutcomeMessage } from '../self-service/ActionError';
import { LockedNotice } from '../self-service/LockedNotice';
import styles from '../self-service/SelfService.module.css';
import { useProtectedAction } from '../verification/VerificationProvider';

/**
 * Nothing about the proof of delivery exists in the page until the recipient is verified: the
 * public data has no POD, no hidden <img> is rendered, and the photo URL is only fetched
 * (with the token) after verification. When the token expires the data is dropped again.
 */
export function ProofOfDeliveryPanel({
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
  const headingRef = useRef<HTMLHeadingElement>(null);
  const reveal = useMutation({
    mutationFn: () =>
      run('viewProofOfDelivery', (token) =>
        queryClient.fetchQuery({ ...privateDetailsQuery(api, tracking.code, token), staleTime: 0 }),
      ),
    // The button that started this is replaced by the photo: move focus to the section.
    onSuccess: (outcome) => {
      if (outcome.status === 'success') requestAnimationFrame(() => headingRef.current?.focus());
    },
  });

  const pod = privateDetails.data?.proofOfDelivery ?? null;

  return (
    <section className={styles.panel} aria-labelledby="pod-title">
      <h3 id="pod-title" ref={headingRef} tabIndex={-1} className={styles.panelTitle}>
        {t('pod.title')}
      </h3>
      {availability.state === 'locked' ? (
        <LockedNotice
          action="viewProofOfDelivery"
          reason={availability.reason}
          sender={tracking.senderName}
        />
      ) : pod ? (
        <ProofOfDeliveryContent pod={pod} />
      ) : privateDetails.verified && privateDetails.isPending ? (
        <p className={styles.muted} role="status">
          {t('pod.loading')}
        </p>
      ) : (
        <>
          <p className={styles.muted}>{t('pod.lockedHint')}</p>
          <div className={styles.actions}>
            <Button onClick={() => reveal.mutate()} loading={reveal.isPending}>
              {t('pod.reveal')}
            </Button>
          </div>
          {privateDetails.isError && !reveal.isPending && (
            <Alert tone="error">{t('action.error.network')}</Alert>
          )}
          <ActionOutcomeMessage
            outcome={reveal.data}
            action="viewProofOfDelivery"
            sender={tracking.senderName}
          />
        </>
      )}
    </section>
  );
}

function ProofOfDeliveryContent({ pod }: { pod: ProofOfDelivery }) {
  const { t } = useI18n();
  const ctx = useDateContext();
  const [photoFailed, setPhotoFailed] = useState(false);
  return (
    <figure className={styles.panel}>
      {photoFailed ? (
        <Alert tone="warning">{t('pod.photoError')}</Alert>
      ) : (
        <img
          className={styles.photo}
          src={pod.photoUrl}
          alt={t('pod.photoAlt')}
          width={400}
          height={300}
          decoding="async"
          onError={() => setPhotoFailed(true)}
        />
      )}
      <figcaption>
        <dl className={styles.summary}>
          <dt>{t('pod.receivedBy')}</dt>
          <dd>{pod.receivedBy}</dd>
          <dt>{t('pod.deliveredAt')}</dt>
          <dd>
            <time dateTime={pod.deliveredAt}>{formatEventTime(pod.deliveredAt, ctx)}</time>
          </dd>
        </dl>
      </figcaption>
    </figure>
  );
}
