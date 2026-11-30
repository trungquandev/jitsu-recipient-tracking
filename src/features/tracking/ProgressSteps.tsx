import { PROGRESS_STEPS, type TrackingStatus } from '../../domain/tracking';
import { progressPosition, stepStates } from './progress';
import { useI18n } from '../../i18n/I18nProvider';
import styles from './Tracking.module.css';

export function ProgressSteps({ status }: { status: TrackingStatus }) {
  const { t } = useI18n();
  const states = stepStates(status);
  return (
    <ol className={styles.progress} aria-label={t('progress.label')}>
      {PROGRESS_STEPS.map((step, index) => {
        const state = states[index]!;
        const label = state === 'failed' ? t('status.FAILED_ATTEMPT') : t(`status.${step}`);
        const isCurrent = index === progressPosition[status];
        return (
          <li
            key={step}
            className={[styles.step, styles[state]].join(' ')}
            aria-current={isCurrent ? 'step' : undefined}
          >
            <span className={styles.marker} aria-hidden="true">
              {state === 'complete' ? '✓' : state === 'failed' ? '!' : ''}
            </span>
            <span>{label}</span>
            <span className="visually-hidden">({t(`progress.${state}`)})</span>
          </li>
        );
      })}
    </ol>
  );
}
