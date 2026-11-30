import { useState } from 'react'
import { ALL_SHOPS } from '../../../app/store/shopSlice.ts'
import { useAppSelector } from '../../../app/store/hooks.ts'
import type { ReturnListParams, ReturnStatus } from '../../../lib/api/returns.ts'
import { storeDateKey } from '../../../lib/storeTime.ts'

export type ReturnPeriod = 'all' | '7' | '30' | 'year'

export interface ReturnFilters {
  search: string
  status: ReturnStatus | ''
  period: ReturnPeriod
  createdIn: '' | 'crm' | 'shopify'
  order: 'desc' | 'asc'
  page: number
  pageSize: number
}

export const DEFAULT_RETURN_FILTERS: ReturnFilters = {
  search: '',
  status: '',
  period: '30',
  createdIn: '',
  order: 'desc',
  page: 1,
  pageSize: 25,
}

export function toReturnParams(
  filters: ReturnFilters,
  shop: string,
  today: string,
): ReturnListParams {
  return {
    ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.createdIn ? { created_in: filters.createdIn } : {}),
    ...(filters.period === '7' || filters.period === '30'
      ? { days: Number(filters.period) }
      : {}),
    ...(filters.period === 'year' ? { date_from: `${today.slice(0, 4)}-01-01` } : {}),
    order: filters.order,
    page: filters.page,
    page_size: filters.pageSize,
    ...(shop && shop !== ALL_SHOPS ? { shop } : {}),
  }
}

/**
 * The list's filters, kept by the page. A change goes back to page 1 — as does choosing another
 * store in the top bar.
 */
export function useReturnFilters() {
  const shop = useAppSelector((state) => state.shop.selected)
  const [state, setState] = useState({ shop, filters: DEFAULT_RETURN_FILTERS })
  const [today] = useState(() => storeDateKey(new Date().toISOString()))
  // React's "adjust state while rendering": another store starts at its first page.
  if (state.shop !== shop) {
    setState({ shop, filters: { ...state.filters, page: 1 } })
  }
  const filters = state.filters
  const setFilters = (changes: Partial<ReturnFilters>) =>
    setState((current) => ({
      ...current,
      filters: { ...current.filters, page: 1, ...changes },
    }))

  return {
    filters,
    params: toReturnParams(filters, shop, today),
    setFilters,
    reset: () => setFilters({ ...DEFAULT_RETURN_FILTERS, pageSize: filters.pageSize }),
    hasFilters:
      filters.search !== '' ||
      filters.status !== '' ||
      filters.createdIn !== '' ||
      filters.period !== DEFAULT_RETURN_FILTERS.period ||
      filters.order !== DEFAULT_RETURN_FILTERS.order,
  }
}
