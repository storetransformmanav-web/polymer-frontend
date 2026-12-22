import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAppDispatch } from '../../../app/store/hooks.ts'
import { fetchProductDetails } from '../../../app/store/productsSlice.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { productSyncPrefix } from './useProductSyncHistory.ts'

/** The API takes 1–100 lines per revise. */
export const MAX_REVISE_LINES = 100

/**
 * Puts recorded CRM changes back (`POST /products/{id}/activity/revise`). Never retried. When the backend
 * answers, the history is read again (the revise appears as new lines), and the product and its sync
 * badge are re-read so the restored values and the push to the store show.
 */
export function useReviseActivity(productId: string, shop: string | undefined) {
  const queryClient = useQueryClient()
  const dispatch = useAppDispatch()
  const mutation = useMutation({
    mutationFn: (ids: (string | number)[]) =>
      api.products.reviseActivity(productId, ids.slice(0, MAX_REVISE_LINES), shop),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['product-activity', productId] })
      void queryClient.invalidateQueries({ queryKey: productSyncPrefix(productId) })
      void dispatch(fetchProductDetails({ id: productId, force: true }))
    },
  })
  return {
    revise: mutation.mutateAsync,
    isRevising: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}
