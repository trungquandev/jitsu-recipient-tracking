import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import type { ProtectedResult } from '../api/trackingApi';
import type { Tracking } from '../domain/tracking';
import { mergeSnapshot } from './reconcile';
import { trackingKeys } from './trackingQueries';

/** Writes the response of an authenticated change into the public and private caches. */
export function useApplyProtectedResult(code: string) {
  const queryClient = useQueryClient();
  return useCallback(
    (result: ProtectedResult) => {
      queryClient.setQueryData<Tracking>(trackingKeys.detail(code), (old) =>
        mergeSnapshot(old, result.tracking),
      );
      queryClient.setQueryData(trackingKeys.private(code), result.privateDetails);
    },
    [code, queryClient],
  );
}
