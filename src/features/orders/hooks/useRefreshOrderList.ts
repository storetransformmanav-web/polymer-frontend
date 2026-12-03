import { useCallback } from 'react'
import { useAppDispatch, useAppSelector } from '../../../app/store/hooks.ts'
import { fetchOrders } from '../../../app/store/ordersSlice.ts'

/**
 * Refreshes the orders list for the current filters in the background. Whatever is on screen stays
 * until the new copy arrives, so nothing flashes or shows a loader.
 */
export function useRefreshOrderList() {
  const dispatch = useAppDispatch()
  const filters = useAppSelector((state) => state.orders.filters)

  return useCallback(() => {
    void dispatch(fetchOrders({ filters, force: true }))
  }, [dispatch, filters])
}
