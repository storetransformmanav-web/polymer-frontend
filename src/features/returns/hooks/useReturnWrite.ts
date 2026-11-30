import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { ApiError, toUserMessage } from '../../../lib/api/ApiError.ts'
import type { ReturnRecord, ReturnWriteResult } from '../../../lib/api/returns.ts'
import { outcomeUnknown } from '../utils/format.ts'
import { RETURNS_KEY, returnKey } from './useReturnQueries.ts'

/** What a screen is told once Shopify has done something. */
export type ReturnChanged = (result: ReturnWriteResult) => void

export const UNKNOWN_OUTCOME =
  'No clear answer came back, so Shopify may already have done this. Don’t try again yet: refresh from Shopify and check first.'

/** The new copy, keeping what the old one knew and the answer left out (customer, order, store). */
function merge(old: ReturnRecord, next: ReturnRecord): ReturnRecord {
  return {
    ...next,
    orderId: next.orderId ?? old.orderId,
    orderName: next.orderName ?? old.orderName,
    orderNumber: next.orderNumber ?? old.orderNumber,
    shopKey: next.shopKey ?? old.shopKey,
    shopName: next.shopName ?? old.shopName,
    currency: next.currency ?? old.currency,
    customerName: next.customerName ?? old.customerName,
  }
}

/**
 * One change to a return or a refund. **Never retried**, and a second press while one is running
 * is ignored. On success the screen is redrawn from `result.return` at once, then the returns are
 * read again; `onChanged` lets the page re-read the order (payment status, stock, timeline).
 * A change whose outcome is unknown re-reads too and says not to repeat it.
 */
export function useReturnWrite(onChanged?: () => void) {
  const queryClient = useQueryClient()
  const running = useRef(false)

  const reread = () => {
    void queryClient.invalidateQueries({ queryKey: RETURNS_KEY })
    void queryClient.invalidateQueries({ queryKey: ['order-summary'] })
    onChanged?.()
  }

  const mutation = useMutation({
    mutationFn: (send: () => Promise<ReturnWriteResult>) => send(),
    retry: false,
    onSuccess: (result) => {
      const next = result.return
      if (next) {
        queryClient.setQueryData<ReturnRecord>(returnKey(next.id), (old) =>
          old ? merge(old, next) : next,
        )
        queryClient.setQueriesData<ReturnRecord[]>(
          { queryKey: ['returns', 'order'] },
          (list) => list?.map((item) => (item.id === next.id ? merge(item, next) : item)),
        )
      }
      reread()
    },
    onError: (error) => {
      // 409 = "not possible in the return's current state": what is on screen is out of date.
      const stale = error instanceof ApiError && error.status === 409
      if (stale || outcomeUnknown(error)) reread()
    },
  })

  const unknown = mutation.isError && outcomeUnknown(mutation.error)

  return {
    /** Resolves with the answer, or null when it failed (or one was already running). */
    async run(send: () => Promise<ReturnWriteResult>): Promise<ReturnWriteResult | null> {
      if (running.current) return null
      running.current = true
      try {
        return await mutation.mutateAsync(send)
      } catch {
        return null
      } finally {
        running.current = false
      }
    },
    isRunning: mutation.isPending,
    error: mutation.isError
      ? unknown
        ? `${toUserMessage(mutation.error)} ${UNKNOWN_OUTCOME}`
        : toUserMessage(mutation.error)
      : null,
    outcomeUnknown: unknown,
    reset: mutation.reset,
  }
}

/** The backend's words after a change, with its warnings. */
export const successText = (result: ReturnWriteResult, fallback: string) =>
  [result.message || fallback, ...result.warnings].join(' ')
