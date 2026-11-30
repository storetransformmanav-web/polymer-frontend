import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type {
  Calculation,
  ReturnListParams,
  ReturnRecord,
} from '../../../lib/api/returns.ts'

const STALE_MS = 30_000
/** The pause after the last change before Shopify is asked for the figures. */
const CALCULATE_DELAY_MS = 500

/** Every returns query starts with this, so a change can re-read them all. */
export const RETURNS_KEY = ['returns'] as const
export const orderReturnsKey = (order: string) => ['returns', 'order', order] as const
export const returnKey = (ref: string) => ['returns', 'one', ref] as const

/** The order's returns (from the CRM database). Asked for only while `enabled`. */
export function useOrderReturns(order: string, shop: string | null, enabled: boolean) {
  return useQuery({
    queryKey: orderReturnsKey(order),
    queryFn: () => api.returns.forOrder(order, shop),
    staleTime: STALE_MS,
    enabled,
  })
}

/** One return; `preview` (the list row) is drawn while it loads. */
export function useReturnDetail(ref: string, preview?: ReturnRecord) {
  return useQuery({
    queryKey: returnKey(ref),
    queryFn: () => api.returns.detail(ref),
    staleTime: STALE_MS,
    placeholderData: preview,
  })
}

export function useReturnsList(params: ReturnListParams) {
  return useQuery({
    queryKey: ['returns', 'list', params],
    queryFn: () => api.returns.list(params),
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  })
}

/** What can be returned — Shopify is asked each time the Return screen opens. */
export function useReturnable(order: string, shop: string | null) {
  return useQuery({
    queryKey: ['return-ask', 'returnable', order],
    queryFn: () => api.returns.returnable(order, shop),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export interface LiveCalculation {
  /** Shopify's latest figures; null while there is nothing to work out. */
  figures: Calculation | null
  /** True only when `figures` belong to exactly what is chosen now. */
  isCurrent: boolean
  isLoading: boolean
  /** The backend's message when Shopify refused the choice. */
  error: string | null
  retry: () => void
}

/**
 * Shopify's figures for what is chosen, asked again a moment after each change. `body` null means
 * there is nothing to ask. Never shows figures as current when they are for an earlier choice.
 */
export function useCalculation<Body extends object>(
  scope: string,
  body: Body | null,
  calculate: (body: Body) => Promise<Calculation>,
): LiveCalculation {
  const wanted = body ? JSON.stringify(body) : null
  const [asked, setAsked] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setAsked(wanted), CALCULATE_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [wanted])

  const query = useQuery({
    queryKey: ['return-ask', 'calculate', scope, asked],
    queryFn: () => calculate(JSON.parse(asked as string) as Body),
    enabled: asked !== null && wanted !== null,
    placeholderData: keepPreviousData,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  const settled = wanted !== null && asked === wanted
  return {
    figures: wanted === null || query.isError ? null : (query.data ?? null),
    isCurrent:
      settled && query.isSuccess && !query.isPlaceholderData && !query.isFetching,
    isLoading: wanted !== null && (!settled || query.isFetching),
    error: settled && query.isError ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}
