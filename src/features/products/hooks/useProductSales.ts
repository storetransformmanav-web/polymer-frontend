import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { ProductSalesParams } from '../../../lib/api/productSales.ts'

export interface ProductSalesFilters {
  /** `YYYY-MM-DD` or ''; both empty leaves the period to the backend. */
  from: string
  to: string
  groupBy: NonNullable<ProductSalesParams['group_by']>
}

const DEFAULT_FILTERS: ProductSalesFilters = { from: '', to: '', groupBy: 'auto' }

/** One product's sales for its Sales History tab; asked for only when the tab is opened. */
export function useProductSales(productId: string, shop: string | undefined) {
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const params: ProductSalesParams = {
    group_by: filters.groupBy,
    ...(filters.from ? { date_from: filters.from } : {}),
    ...(filters.to ? { date_to: filters.to } : {}),
    ...(shop ? { shop } : {}),
  }
  const query = useQuery({
    queryKey: ['product-sales', productId, params],
    queryFn: () => api.products.sales(productId, params),
    enabled: productId !== '',
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  return {
    filters,
    sales: query.data ?? null,
    isPending: query.isPending,
    isFetching: query.isFetching,
    isShowingPrevious: query.isPlaceholderData,
    error: query.isError ? toUserMessage(query.error) : null,
    hasFilters: filters.from !== '' || filters.to !== '' || filters.groupBy !== 'auto',
    setFilters: (changes: Partial<ProductSalesFilters>) =>
      setFilters((current) => ({ ...current, ...changes })),
    resetFilters: () => setFilters(DEFAULT_FILTERS),
    retry: () => void query.refetch(),
  }
}
