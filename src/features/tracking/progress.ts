import { PROGRESS_STEPS, type TrackingStatus } from '../../domain/tracking';

export type StepState = 'complete' | 'current' | 'upcoming' | 'failed';

/** Index of the status on the main path; a failed attempt sits where "Delivered" would. */
export const progressPosition: Record<TrackingStatus, number> = {
  LABEL_CREATED: 0,
  AT_WAREHOUSE: 1,
  OUT_FOR_DELIVERY: 2,
  DELIVERED: 3,
  FAILED_ATTEMPT: 3,
};

export function stepStates(status: TrackingStatus): StepState[] {
  const current = progressPosition[status];
  return PROGRESS_STEPS.map((_, index) => {
    if (index < current) return 'complete';
    if (index > current) return 'upcoming';
    if (status === 'FAILED_ATTEMPT') return 'failed';
    return status === 'DELIVERED' ? 'complete' : 'current';
  });
}
