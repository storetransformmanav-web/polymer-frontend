import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { ProductSalesOrdersParams } from '../../../lib/api/productSales.ts'
import { matchesSearch } from '../utils/tableSearch.ts'

/** The most pages of 100 read to search through: 2,000 orders. */
const SEARCH_PAGES = 20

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
  const [search, setSearchText] = useState('')
  const term = search.trim()

  const scope = {
    ...(variantId ? { variant_id: variantId } : {}),
    date_from: period.date_from,
    date_to: period.date_to,
    ...(shop ? { shop } : {}),
  }

  const params: ProductSalesOrdersParams = { ...scope, page, page_size: pageSize }
  const query = useQuery({
    queryKey: ['product-sales-orders', productId, params],
    queryFn: () => api.products.salesOrders(productId, params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  // The API has no search: while something is typed every page is read once, and the
  // matching and paging are done here.
  const all = useQuery({
    queryKey: ['product-sales-orders', productId, 'all', scope],
    queryFn: async () => {
      const get = (next: number) =>
        api.products.salesOrders(productId, { ...scope, page: next, page_size: 100 })
      const first = await get(1)
      const orders = [...first.orders]
      for (let next = 2; next <= Math.min(first.totalPages, SEARCH_PAGES); next += 1) {
        orders.push(...(await get(next)).orders)
      }
      return { ...first, orders, capped: first.totalPages > SEARCH_PAGES }
    },
    enabled: term !== '',
    staleTime: 30_000,
  })

  const source = term ? all : query
  let result = query.data ?? null
  if (term) {
    result = null
    if (all.data) {
      const found = all.data.orders.filter((order) =>
        matchesSearch(
          term.replaceAll('#', ''),
          order.number,
          order.customer,
          order.sku,
          order.variant,
        ),
      )
      result = {
        ...all.data,
        orders: found.slice((page - 1) * pageSize, page * pageSize),
        total: found.length,
        totalPages: Math.max(1, Math.ceil(found.length / pageSize)),
      }
    }
  }

  return {
    variantId,
    page,
    pageSize,
    search,
    /** Only the newest orders could be searched: there are more than are read. */
    capped: term !== '' && Boolean(all.data?.capped),
    result,
    isFetching: source.isFetching,
    error: source.isError ? toUserMessage(source.error) : null,
    setSearch: (text: string) => {
      setSearchText(text)
      setPage(1)
    },
    setVariant: (id: string) => {
      setVariantId(id)
      setPage(1)
    },
    setPage,
    setPageSize: (size: number) => {
      setPageSize(size)
      setPage(1)
    },
    retry: () => void source.refetch(),
  }
}
