import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'

/** The API takes 1–100 lines per revise. */
export const MAX_REVISE_LINES = 100

/**
 * Puts recorded CRM changes of a collection back in Shopify
 * (`POST /collections/{id}/activity/revise`). Never retried. The change is made in Shopify at once, so
 * when the backend answers the collection and its history are read again (the revise appears at the top
 * as new "revise" lines).
 */
export function useReviseCollectionActivity(
  collectionId: string,
  shop: string | undefined,
) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (ids: (string | number)[]) =>
      api.collections.reviseActivity(collectionId, ids.slice(0, MAX_REVISE_LINES), shop),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['collection-activity', collectionId],
      })
      void queryClient.invalidateQueries({ queryKey: ['collections'] })
    },
  })
  return {
    revise: mutation.mutateAsync,
    isRevising: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}
