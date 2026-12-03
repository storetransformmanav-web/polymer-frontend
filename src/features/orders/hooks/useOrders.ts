import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../../../app/store/hooks.ts'
import {
  fetchOrders,
  hasActiveOrderFilters,
  orderFiltersChanged,
  orderFiltersReset,
  ordersCacheKey,
  orderStatusesKey,
  prefetchOrders,
  type OrderFilters,
} from '../../../app/store/ordersSlice.ts'
import { useShopSettled } from '../../../hooks/useShopSettled.ts'
import { matchesStatusFilters } from '../utils/statusFilter.ts'

/**
 * Everything the Orders page needs, backed by the `orders` Redux slice (see
 * ordersSlice.ts for the caching strategy).
 *
 * `data` is whatever can be shown *right now*: the current query's cached page, or —
 * while a new query with the same statuses loads — the previous page.
 * `isPending` is true only when there's nothing at all to show yet.
 */
export function useOrders() {
  const dispatch = useAppDispatch()
  const filters = useAppSelector((state) => state.orders.filters)
  const entry = useAppSelector(
    (state) => state.orders.entries[ordersCacheKey(state.orders.filters)],
  )
  const lastData = useAppSelector((state) => state.orders.lastData)
  const lastStatuses = useAppSelector((state) => state.orders.lastStatuses)
  const facets = useAppSelector((state) => state.orders.facets)

  const key = ordersCacheKey(filters)

  // Load the current page (a no-op if it's cached and fresh) whenever the
  // query changes; stale cached data is shown instantly and refreshed here.
  // Not before the starting store is known, or the list would be read twice.
  const storeKnown = useShopSettled()
  useEffect(() => {
    if (storeKnown) dispatch(prefetchOrders())
  }, [dispatch, key, storeKnown])

  const failed = entry?.error != null && entry.data == null
  // The previous rows stay only while the statuses are the same (paging, sorting, searching…).
  const previous = lastStatuses === orderStatusesKey(filters) ? lastData : null
  const data = entry?.data ?? (failed ? null : previous)

  // Only orders of the chosen statuses are listed, even if the answer holds others.
  const answered = data?.items ?? []
  const items = answered.filter((order) => matchesStatusFilters(order, filters))

  return {
    filters,
    data,
    items,
    /** Orders in the answer that are not of the chosen statuses (the server's mistake). */
    mismatched: answered.length - items.length,
    /** Nothing to show yet (first load). */
    isPending: data === null && !failed,
    /** Showing results while a newer query (or a refresh) is in flight. */
    isFetching: entry?.isFetching ?? true,
    /** The rows on screen belong to the previous query. */
    isShowingPrevious: entry?.data == null && data !== null,
    error: failed ? (entry?.error ?? null) : null,
    hasFilters: hasActiveOrderFilters(filters),
    facets,

    setFilters: (changes: Partial<OrderFilters>) =>
      dispatch(orderFiltersChanged(changes)),
    resetFilters: () => dispatch(orderFiltersReset()),
    retry: () => dispatch(fetchOrders({ filters, force: true })),
  }
}
