import { useState } from 'react'
import { Link } from 'react-router-dom'
import { DetailSkeleton } from '../../../components/ui/DetailSection.tsx'
import {
  DetailsHeader,
  HeaderChip,
  HeaderTile,
  StatusPill,
} from '../../../components/ui/DetailsHeader.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  ArchiveIcon,
  OrdersIcon,
  StoreIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import { orderDetailsKey, fetchOrderDetails } from '../../../app/store/ordersSlice.ts'
import { useAppDispatch } from '../../../app/store/hooks.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { ReturnRecord } from '../../../lib/api/returns.ts'
import { useReturnDetail } from '../hooks/useReturnQueries.ts'
import { humanize, returnTitle, statusTone } from '../utils/format.ts'
import { ProcessReturnView } from './ProcessReturnView.tsx'
import { ReturnActionDialog, type DialogAction } from './ReturnActionDialogs.tsx'
import { ReturnCard } from './ReturnCard.tsx'
import { SECONDARY } from './shared.tsx'

/** One return (`GET /returns/{ref}`), opened from the list; the list row is drawn meanwhile. */
export function ReturnDetailsView({
  reference,
  preview,
  onBack,
}: {
  reference: string
  preview?: ReturnRecord
  onBack: () => void
}) {
  const query = useReturnDetail(reference, preview)
  const record = query.data
  const dispatch = useAppDispatch()
  const [dialog, setDialog] = useState<DialogAction | null>(null)
  const [processing, setProcessing] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const orderRef = record?.orderNumber ?? record?.orderId ?? null
  const orderName =
    record?.orderName ?? (record?.orderNumber ? `#${record.orderNumber}` : null)

  // If this order's page was opened, its payment status, stock and timeline are read again.
  const rereadOrder = () => {
    if (!orderRef) return
    const arg = { ref: orderRef, shop: record?.shopKey ?? null }
    void dispatch((inner, getState) => {
      if (getState().orders.details[orderDetailsKey(arg.ref, arg.shop)]) {
        void inner(fetchOrderDetails({ ...arg, force: true }))
      }
    })
  }

  if (!record) {
    return query.isError ? (
      <div className="flex flex-col items-start gap-3">
        <FormMessage tone="error">{toUserMessage(query.error)}</FormMessage>
        <div className="flex gap-2">
          <button
            type="button"
            className={SECONDARY}
            onClick={() => void query.refetch()}
          >
            Try again
          </button>
          <button type="button" className={SECONDARY} onClick={onBack}>
            Back to list
          </button>
        </div>
      </div>
    ) : (
      <DetailSkeleton />
    )
  }

  return (
    <article className="border-border bg-bg flex flex-col overflow-hidden rounded-2xl border">
      <DetailsHeader
        visual={
          <HeaderTile>
            <ArchiveIcon width={26} height={26} />
          </HeaderTile>
        }
        title={<>Return {returnTitle(record)}</>}
        status={
          <>
            <StatusPill
              label={humanize(record.status)}
              tone={statusTone(record.status)}
            />
            {query.isFetching && (
              <span role="status" className="text-text-muted text-[0.72rem]">
                Updating…
              </span>
            )}
          </>
        }
        chips={
          <>
            {orderRef && (
              <HeaderChip icon={OrdersIcon} label="Order">
                <Link
                  to={`/orders/${encodeURIComponent(orderRef)}${record.shopKey ? `?shop=${encodeURIComponent(record.shopKey)}` : ''}`}
                  className="text-accent font-semibold hover:underline"
                >
                  Order {orderName ?? ''}
                </Link>
              </HeaderChip>
            )}
            {record.customerName && (
              <HeaderChip icon={UsersIcon} label="Customer">
                {record.customerName}
              </HeaderChip>
            )}
            {record.shopName && (
              <HeaderChip icon={StoreIcon} label="Store">
                {record.shopName}
              </HeaderChip>
            )}
          </>
        }
        onBack={onBack}
      />
      <div className="bg-surface border-border flex flex-col gap-3 border-t p-3 sm:p-5">
        {notice && <FormMessage tone="success">{notice}</FormMessage>}
        {query.isError && (
          <FormMessage tone="error">{toUserMessage(query.error)}</FormMessage>
        )}
        {processing ? (
          <ProcessReturnView
            record={record}
            onCancel={() => setProcessing(false)}
            onDone={(message) => {
              setNotice(message)
              setProcessing(false)
            }}
            onChanged={rereadOrder}
          />
        ) : (
          <ReturnCard
            // The list row may lack the lines: no button until the full return has arrived.
            record={query.isPlaceholderData ? { ...record, actions: [] } : record}
            onAction={(action) => {
              setNotice(null)
              if (action === 'process') setProcessing(true)
              else setDialog(action)
            }}
          />
        )}
      </div>
      {dialog && (
        <ReturnActionDialog
          action={dialog}
          record={record}
          onChanged={rereadOrder}
          onDone={setNotice}
          onClose={() => setDialog(null)}
        />
      )}
    </article>
  )
}
