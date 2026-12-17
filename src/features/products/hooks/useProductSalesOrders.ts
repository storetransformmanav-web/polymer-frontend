import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { ProductSalesOrdersParams } from '../../../lib/api/productSales.ts'

interface Period {
  date_from: string
  date_to: string
}

/** The orders with one product, for the period the tab's figures cover. */
export function useProductSalesOrders(
  productId: string,
  shop: string | undefined,
  period: Period,
) {
  const [variantId, setVariantId] = useState('')
  const [pageSize, setPageSize] = useState(25)
  // The page belongs to one period: another period starts again at page 1.
  const periodKey = `${period.date_from}|${period.date_to}`
  const [paging, setPaging] = useState({ period: periodKey, page: 1 })
  const page = paging.period === periodKey ? paging.page : 1
  const setPage = (next: number) => setPaging({ period: periodKey, page: next })

  const params: ProductSalesOrdersParams = {
    ...(variantId ? { variant_id: variantId } : {}),
    date_from: period.date_from,
    date_to: period.date_to,
    ...(shop ? { shop } : {}),
    page,
    page_size: pageSize,
  }
  const query = useQuery({
    queryKey: ['product-sales-orders', productId, params],
    queryFn: () => api.products.salesOrders(productId, params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  return {
    variantId,
    page,
    pageSize,
    result: query.data ?? null,
    isFetching: query.isFetching,
    error: query.isError ? toUserMessage(query.error) : null,
    setVariant: (id: string) => {
      setVariantId(id)
      setPage(1)
    },
    setPage,
    setPageSize: (size: number) => {
      setPageSize(size)
      setPage(1)
    },
    retry: () => void query.refetch(),
  }
}
