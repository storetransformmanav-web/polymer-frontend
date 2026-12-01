import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { DetailSkeleton } from '../../../components/ui/DetailSection.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { RefreshIcon, SpinnerIcon } from '../../../components/ui/icons.tsx'
import { useAccess } from '../../../hooks/useAccess.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { ReturnRecord } from '../../../lib/api/returns.ts'
import { orderReturnsKey, useOrderReturns } from '../hooks/useReturnQueries.ts'
import { CreateReturnView, type CreatedReturn } from './CreateReturnView.tsx'
import { ProcessReturnView } from './ProcessReturnView.tsx'
import { RefundView, type RefundableLine } from './RefundView.tsx'
import { ReturnActionDialog, type DialogAction } from './ReturnActionDialogs.tsx'
import { ReturnCard } from './ReturnCard.tsx'
import { SECONDARY } from './shared.tsx'
import { RETURN_LIST_SCREEN, type ReturnScreen } from '../utils/screen.ts'

export interface ReturnOrder {
  /** The order's CRM id (it can't be confused between stores, unlike the number). */
  id: string
  shop: string | null
  currency: string | null
  lines: RefundableLine[]
  shippingCharged: string | null
  /** How it was paid ("Shopify Payments"), when the order says. */
  paymentName?: string | null
}

/**
 * The order page's **Returns** tab: the order's returns with the buttons Shopify allows, and the
 * Return, Refund and Restock-and-refund screens in the same place.
 */
export function OrderReturnsPanel({
  order,
  screen,
  onScreen,
  onChanged,
}: {
  order: ReturnOrder
  screen: ReturnScreen
  onScreen: (screen: ReturnScreen) => void
  /** Re-reads the order (payment status, items, stock, timeline) and the list behind it. */
  onChanged: () => void
}) {
  const canView = useAccess('returns').canView
  const [notice, setNotice] = useState<string | null>(null)
  /** The window open over the list: which button, on which return. */
  const [dialog, setDialog] = useState<{
    action: DialogAction
    record: ReturnRecord
  } | null>(null)
  const returns = useOrderReturns(order.id, order.shop, canView)
  const queryClient = useQueryClient()

  // "Refresh from Shopify": the backend reads Shopify again, then the order is re-read too.
  const refresh = useMutation({
    mutationFn: () => api.returns.forOrder(order.id, order.shop, true),
    retry: false,
    onSuccess: (fresh) => {
      queryClient.setQueryData(orderReturnsKey(order.id), fresh)
      void queryClient.invalidateQueries({ queryKey: ['returns', 'one'] })
      void queryClient.invalidateQueries({ queryKey: ['returns', 'list'] })
      onChanged()
    },
  })

  const back = () => onScreen(RETURN_LIST_SCREEN)
  const finish = (message: string) => {
    setNotice(message)
    back()
  }

  function created({ message, record, wantsLabel }: CreatedReturn) {
    finish(message)
    if (wantsLabel && record) setDialog({ action: 'label', record })
  }

  if (screen.kind === 'return') {
    return (
      <CreateReturnView
        order={order.id}
        shop={order.shop}
        currency={order.currency}
        onCancel={back}
        onCreated={created}
        onChanged={onChanged}
      />
    )
  }
  if (screen.kind === 'refund') {
    return (
      <RefundView
        order={order.id}
        shop={order.shop}
        currency={order.currency}
        lines={order.lines}
        shippingCharged={order.shippingCharged}
        paymentName={order.paymentName}
        onCancel={back}
        onDone={finish}
        onChanged={onChanged}
      />
    )
  }
  if (screen.kind === 'process') {
    return (
      <ProcessReturnView
        key={screen.record.id}
        record={screen.record}
        paymentName={order.paymentName}
        onCancel={back}
        onDone={finish}
        onChanged={onChanged}
      />
    )
  }

  const list = returns.data
  return (
    <div className="flex flex-col gap-3">
      {notice && <FormMessage tone="success">{notice}</FormMessage>}
      {canView && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={refresh.isPending}
            onClick={() => {
              setNotice(null)
              refresh.mutate()
            }}
            className={SECONDARY}
            title="Changed something in Shopify admin? Read it again now."
          >
            {refresh.isPending ? (
              <SpinnerIcon width={14} height={14} className="animate-spin" />
            ) : (
              <RefreshIcon width={14} height={14} />
            )}
            {refresh.isPending ? 'Reading Shopify…' : 'Refresh from Shopify'}
          </button>
        </div>
      )}
      {refresh.isError && (
        <FormMessage tone="error">{toUserMessage(refresh.error)}</FormMessage>
      )}

      {!canView ? (
        <p className="text-text-muted m-0 text-[0.84rem]">
          You don’t have permission to see this order’s returns.
        </p>
      ) : list === undefined && returns.isPending ? (
        <DetailSkeleton />
      ) : list === undefined ? (
        <div className="flex flex-col items-start gap-2">
          <FormMessage tone="error">{toUserMessage(returns.error)}</FormMessage>
          <button
            type="button"
            onClick={() => void returns.refetch()}
            className={SECONDARY}
          >
            Try again
          </button>
        </div>
      ) : list.length === 0 ? (
        <p className="border-border-strong bg-bg text-text-muted m-0 border p-6 text-center text-[0.84rem]">
          This order has no returns.
        </p>
      ) : (
        <>
          {returns.isError && (
            <FormMessage tone="error">{toUserMessage(returns.error)}</FormMessage>
          )}
          {list.map((record) => (
            <ReturnCard
              key={record.id}
              record={record}
              onAction={(action) => {
                setNotice(null)
                // The order's store and currency fill in what the return's answer may leave out.
                const full = {
                  ...record,
                  shopKey: record.shopKey ?? order.shop,
                  currency: record.currency ?? order.currency,
                }
                if (action === 'process') onScreen({ kind: 'process', record: full })
                else setDialog({ action, record: full })
              }}
            />
          ))}
        </>
      )}

      {dialog && (
        <ReturnActionDialog
          action={dialog.action}
          record={dialog.record}
          onChanged={onChanged}
          onDone={setNotice}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  )
}
