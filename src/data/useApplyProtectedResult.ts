import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import type { ProtectedResult } from '../api/trackingApi';
import type { Tracking } from '../domain/tracking';
import { mergeSnapshot } from './reconcile';
import { trackingKeys } from './trackingQueries';
import { verificationStore } from './verificationStore';

/** Writes the response of an authenticated change into the public and private caches. */
export function useApplyProtectedResult(code: string) {
  const queryClient = useQueryClient();
  return useCallback(
    async (result: ProtectedResult) => {
      // A poll or focus refetch that started before the change would land afterwards and put
      // the old window / reschedule count back: cancel it first.
      await queryClient.cancelQueries({ queryKey: trackingKeys.detail(code) });
      queryClient.setQueryData<Tracking>(trackingKeys.detail(code), (old) =>
        mergeSnapshot(old, result.tracking),
      );
      // If the token expired while the request was in flight, the private part is not kept.
      const token = verificationStore.getToken(code);
      if (token) {
        queryClient.setQueryData(trackingKeys.privateFor(code, token), result.privateDetails);
      }
    },
    [code, queryClient],
  );
}
