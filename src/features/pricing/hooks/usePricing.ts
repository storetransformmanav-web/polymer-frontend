import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import {
  PRICING_MAX_PAGE_SIZE,
  type PriceInput,
  type PriceKind,
  type PriceListParams,
  type PricesParams,
} from '../../../lib/api/pricing.ts'

export interface PriceListFilters {
  kind: PriceKind
  search: string
  /** '' = every list, 'true' = only those switched on, 'false' = only those switched off. */
  active: '' | 'true' | 'false'
  page: number
  pageSize: number
}

export const DEFAULT_PRICE_LIST_FILTERS: PriceListFilters = {
  kind: 'list',
  search: '',
  active: '',
  page: 1,
  pageSize: 50,
}

export function toPriceListParams(filters: PriceListFilters): PriceListParams {
  const params: PriceListParams = {
    kind: filters.kind,
    page: filters.page,
    page_size: Math.min(Math.max(1, filters.pageSize), PRICING_MAX_PAGE_SIZE),
  }
  const search = filters.search.trim()
  if (search) params.search = search
  if (filters.active) params.active = filters.active === 'true'
  return params
}

/** Price lists (or customer price sets): filters, paging and the query behind them — all the server's work. */
export function usePriceLists() {
  const [filters, setFilters] = useState<PriceListFilters>(DEFAULT_PRICE_LIST_FILTERS)
  const params = toPriceListParams(filters)
  const query = useQuery({
    queryKey: ['pricing', 'lists', params],
    queryFn: () => api.pricing.lists(params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  const hasFilters = filters.search.trim() !== '' || filters.active !== ''
  return {
    filters,
    data: query.data ?? null,
    items: query.data?.items ?? [],
    isPending: query.isPending,
    isFetching: query.isFetching,
    isShowingPrevious: query.isPlaceholderData,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    hasFilters,
    /** Anything other than an explicit page change sends the user back to page 1. */
    setFilters: (changes: Partial<PriceListFilters>) =>
      setFilters((current) => ({
        ...current,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      })),
    resetFilters: () =>
      setFilters((current) => ({
        ...DEFAULT_PRICE_LIST_FILTERS,
        kind: current.kind,
        pageSize: current.pageSize,
      })),
    retry: () => void query.refetch(),
  }
}

export const PRICE_FLAGS = [
  'all',
  'out_of_date',
  'zero',
  'above_retail',
  'not_on_website',
] as const
export type PriceFlag = (typeof PRICE_FLAGS)[number]

export interface PriceFilters {
  flag: PriceFlag
  search: string
  page: number
  pageSize: number
}

/** One list's prices (and the list itself, which the answer carries). Asked for when its tab opens. */
export function usePrices(code: string, kind: PriceKind) {
  const [filters, setFilters] = useState<PriceFilters>({
    flag: 'all',
    search: '',
    page: 1,
    pageSize: 50,
  })
  const params: PricesParams = {
    kind,
    flag: filters.flag,
    page: filters.page,
    page_size: Math.min(Math.max(1, filters.pageSize), PRICING_MAX_PAGE_SIZE),
  }
  if (filters.search.trim()) params.search = filters.search.trim()
  const query = useQuery({
    queryKey: ['pricing', 'prices', code, kind, params],
    queryFn: () => api.pricing.prices(code, params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    // A missing list will not appear by asking again.
    retry: false,
  })
  return {
    filters,
    data: query.data ?? null,
    isPending: query.isPending,
    isFetching: query.isFetching,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    setFilters: (changes: Partial<PriceFilters>) =>
      setFilters((current) => ({
        ...current,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      })),
    retry: () => void query.refetch(),
  }
}

/** Every write: never retried, and each re-reads everything under `['pricing']` once the server confirms. */
export function usePricingWrites() {
  const client = useQueryClient()
  const done = () => client.invalidateQueries({ queryKey: ['pricing'] })
  const create = useMutation({
    mutationFn: (body: { code: string; name: string; note?: string }) =>
      api.pricing.create(undefined, body),
    onSuccess: done,
    retry: false,
  })
  const update = useMutation({
    mutationFn: (v: {
      code: string
      kind: PriceKind
      body: { name?: string; note?: string; is_active?: boolean }
    }) => api.pricing.update(v.code, v.kind, undefined, v.body),
    onSuccess: done,
    retry: false,
  })
  const savePrices = useMutation({
    mutationFn: (v: { code: string; kind: PriceKind; prices: PriceInput[] }) =>
      api.pricing.savePrices(v.code, v.kind, undefined, v.prices),
    onSuccess: done,
    retry: false,
  })
  const endPrice = useMutation({
    mutationFn: (v: { code: string; kind: PriceKind; sku: string; minQty?: number }) =>
      api.pricing.endPrice(v.code, v.kind, undefined, v.sku, v.minQty),
    onSuccess: done,
    retry: false,
  })
  const recalculate = useMutation({
    mutationFn: (v: { code: string; kind: PriceKind; dryRun: boolean }) =>
      api.pricing.recalculate(v.code, v.kind, undefined, v.dryRun),
    // A preview changes nothing; only a real recalculation re-reads the prices.
    onSuccess: (answer) => (answer.dryRun ? undefined : done()),
    retry: false,
  })
  const changeCustomers = useMutation({
    mutationFn: (v: { code: string; add?: string[]; remove?: string[] }) =>
      api.pricing.changeCustomers(v.code, undefined, { add: v.add, remove: v.remove }),
    onSuccess: done,
    retry: false,
  })
  return { create, update, savePrices, endPrice, recalculate, changeCustomers }
}

/** The customers on a price list (a price list only, not a customer's own prices). */
export function usePriceCustomers(code: string, enabled: boolean) {
  const [filters, setFilters] = useState({ search: '', page: 1, pageSize: 50 })
  const params: PricesParams = {
    page: filters.page,
    page_size: Math.min(Math.max(1, filters.pageSize), PRICING_MAX_PAGE_SIZE),
  }
  if (filters.search.trim()) params.search = filters.search.trim()
  const query = useQuery({
    queryKey: ['pricing', 'customers', code, params],
    queryFn: () => api.pricing.customers(code, params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    enabled,
    retry: false,
  })
  return {
    filters,
    data: query.data ?? null,
    isPending: query.isPending,
    isFetching: query.isFetching,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    setFilters: (changes: Partial<typeof filters>) =>
      setFilters((current) => ({
        ...current,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      })),
    retry: () => void query.refetch(),
  }
}

/** What was changed in the CRM on a list, newest first (the Activity tab). Asked for only when it is opened. */
export function usePriceHistory(code: string, kind: PriceKind, enabled: boolean) {
  const [paging, setPaging] = useState({ page: 1, pageSize: 50 })
  const params: PricesParams = {
    kind,
    page: paging.page,
    page_size: Math.min(Math.max(1, paging.pageSize), PRICING_MAX_PAGE_SIZE),
  }
  const query = useQuery({
    queryKey: ['pricing', 'history', code, kind, params],
    queryFn: () => api.pricing.history(code, params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    enabled,
    retry: false,
  })
  return {
    paging,
    data: query.data ?? null,
    isPending: query.isPending,
    isFetching: query.isFetching,
    isShowingPrevious: query.isPlaceholderData,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    setPaging: (changes: Partial<typeof paging>) =>
      setPaging((current) => ({
        ...current,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      })),
    retry: () => void query.refetch(),
  }
}
