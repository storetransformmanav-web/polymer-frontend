import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAppDispatch } from '../../../app/store/hooks.ts'
import { orderRowPatched } from '../../../app/store/ordersSlice.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import {
  api,
  type OrderListItem,
  type OrderUpdateBody,
} from '../../../lib/api/endpoints.ts'
import { useRefreshOrderList } from './useRefreshOrderList.ts'

/**
 * Changes a status of one order from the list (`PATCH /orders/{id}`). Never retried. When the
 * backend confirms, the row takes the statuses of the answer's order at once, then the list and
 * the figures are read again.
 */
export function useOrderStatusChange(order: OrderListItem) {
  const dispatch = useAppDispatch()
  const queryClient = useQueryClient()
  const refreshList = useRefreshOrderList()
  const mutation = useMutation({
    mutationFn: (body: OrderUpdateBody) =>
      api.orders.update(order.id, body, order.shop?.key ?? null),
    retry: false,
    onSuccess: (answer) => {
      if (answer.applied === false) return
      dispatch(orderRowPatched({ id: order.id, patch: answer.order ?? {} }))
      refreshList()
      void queryClient.invalidateQueries({ queryKey: ['order-summary'] })
    },
  })

  return {
    change: mutation.mutateAsync,
    isChanging: mutation.isPending,
    error: mutation.isError ? toUserMessage(mutation.error) : null,
  }
}
