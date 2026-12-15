import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLinkedState } from '../../../hooks/useLinkedState.ts'
import { CopyButton } from '../../../components/ui/CopyButton.tsx'
import { DetailSkeleton } from '../../../components/ui/DetailSection.tsx'
import {
  DetailsHeader,
  HeaderChip,
  HeaderTile,
  StatusPill,
} from '../../../components/ui/DetailsHeader.tsx'
import {
  AlertTriangleIcon,
  BarcodeIcon,
  CalendarIcon,
  ShopifyIcon,
  MailIcon,
  OrdersIcon,
  StoreIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { useAccess } from '../../../hooks/useAccess.ts'
import { formatDateTime } from '../../../lib/format.ts'
import {
  OrderReturnsPanel,
  orderReturnStatus,
  RETURN_LIST_SCREEN,
  useOrderReturns,
  type ReturnScreen,
} from '../../returns/index.ts'
import { useOrderDetails } from '../hooks/useOrderDetails.ts'
import { useRefreshOrderList } from '../hooks/useRefreshOrderList.ts'
import {
  customerPath,
  humanize,
  isCancelled,
  orderCustomer,
  orderLabel,
  financialTone,
  fulfillmentTone,
  orderStatusTone,
  shopifyAdminOrderUrl,
} from '../utils/format.ts'
import { returnOrderOf } from '../utils/returnOrder.ts'
import type { StatusField } from '../utils/statusChange.ts'
import { notesCount } from '../utils/tracking.ts'
import { OrderDetailsPanel } from './OrderDetailsPanel.tsx'
import { OrderItemsSummary } from './OrderItemsPanel.tsx'
import { OrderNotesPanel } from './OrderNotesPanel.tsx'
import { OrderStatusCell, type OnStatusChange } from './OrderStatusCell.tsx'
import { OrderStatusDialog } from './OrderStatusDialog.tsx'
import { OrderActivityPanel } from './OrderActivityPanel.tsx'
import { OrderTimelinePanel } from './OrderTimelinePanel.tsx'

type TabId = 'details' | 'items' | 'attributes' | 'returns' | 'events' | 'activity'

interface OrderDetailsViewProps {
  /** The order number from the address (17516). */
  reference: string
  /** The order's store key from the address, when it has one. */
  shop: string | null
  onBack: () => void
  /** What the back button says; "Back to list" by default. */
  backLabel?: string
}

/**
 * An order's full details, shown in place of the list (same page, no overlay). A header card —
 * the order number and its payment and fulfillment status (a pill each, and Cancelled when it is), then its date, customer and store, and under them a
 * summary strip: payment status, fulfillment status, payment method, total items, number of
 * fulfillments and shipping charged — then the tabs **Details**, **Notes & Tracking**,
 * **Returns** and **Timeline**, with **Return** and **Refund** buttons in the header. The header and summary draw straight from the list row while the full record
 * loads, so nothing waits on the network when you come from the list.
 */
export function OrderDetailsView({
  reference,
  shop,
  onBack,
  backLabel = 'Back to list',
}: OrderDetailsViewProps) {
  const details = useOrderDetails(reference, shop)
  const { order, preview } = details
  const [tab, setTab] = useState<TabId>('details')
  // Returns and refunds: who may see the tab and press the two header buttons, and which screen
  // of the tab is showing.
  const returnAccess = useAccess('returns')
  const canRefund = useAccess('refunds').canManage
  const showReturns = returnAccess.canView || canRefund
  const [returnScreen, setReturnScreen] = useState<ReturnScreen>(RETURN_LIST_SCREEN)
  // The tab's count: asked for only once the tab has been opened.
  const [returnsOpened, setReturnsOpened] = useState(false)
  const returns = useOrderReturns(
    order?.id ?? '',
    order?.shop?.key ?? shop,
    Boolean(order) && returnsOpened && returnAccess.canView,
  )
  const openReturns = (screen?: ReturnScreen) => {
    if (screen) setReturnScreen(screen)
    setReturnsOpened(true)
    setTab('returns')
  }
  // After a return or refund Shopify has changed the order too: payment status, items, timeline.
  const queryClient = useQueryClient()
  const refreshList = useRefreshOrderList()
  const orderChanged = () => {
    void details.retry()
    refreshList()
    void queryClient.invalidateQueries({ queryKey: ['order-summary'] })
  }
  const known = order ?? preview
  // A status chosen in the header, waiting for "Yes, update", and what the backend said.
  const canManageOrders = useAccess('orders').canManage
  const [statusChange, setStatusChange] = useState<{
    field: StatusField
    value: string
  } | null>(null)
  const [statusNotice, setStatusNotice] = useState('')
  const askStatusChange: OnStatusChange | undefined = canManageOrders
    ? (_order, field, value) => {
        setStatusNotice('')
        setStatusChange({ field, value })
      }
    : undefined
  const returnStatus = orderReturnStatus(known?.return_status)
  const title = known ? orderLabel(known) : reference
  const created = known?.shopify_created_at
  // Who it is for: the customer's name — a link to their page when they are in the CRM — and,
  // when the addresses name one, their company. (The Customer card doesn't repeat the name.)
  const linkedState = useLinkedState()
  const customerName = known ? orderCustomer(known)?.name : null
  const customerLink = known ? customerPath(known) : null
  const rawCompany =
    order?.shipping_address?.company?.trim() || order?.billing_address?.company?.trim()
  // A company that is just the customer's name again is not shown a second time.
  const company =
    rawCompany && rawCompany.toLowerCase() !== (customerName ?? '').trim().toLowerCase()
      ? rawCompany
      : undefined

  // The summary's figures: the quantities on the order's lines (the list row's count until the
  // lines arrive), the number of fulfillments, and what shipping cost.
  const lineQuantity = order
    ? order.line_items.reduce((sum, line) => sum + (line.quantity ?? 0), 0)
    : 0
  const totalItems = lineQuantity > 0 ? lineQuantity : (known?.items_count ?? 0)
  // The order's email and Shopify ID.
  const email = known?.email?.trim() || known?.customer?.email?.trim() || ''
  const shopifyId = known?.shopify_id != null ? String(known.shopify_id) : ''
  // The order's edit page in the Shopify admin (null when the store's address isn't known).
  const shopifyAdminUrl = known
    ? shopifyAdminOrderUrl(known.shop, known.shopify_id)
    : null
  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: 'details', label: 'Overview' },
    ...(order ? [{ id: 'items' as const, label: 'Items', count: totalItems }] : []),
    ...(order
      ? [
          {
            id: 'attributes' as const,
            label: 'Notes & Tracking',
            count: notesCount(order) || undefined,
          },
        ]
      : []),
    ...(order && showReturns
      ? [
          {
            id: 'returns' as const,
            label: 'Returns',
            count: returns.data?.length || undefined,
          },
        ]
      : []),
    ...(order && order.events.length > 0
      ? [{ id: 'events' as const, label: 'Timeline', count: order.events.length }]
      : []),
    ...(order ? [{ id: 'activity' as const, label: 'Activity' }] : []),
  ]

  if (details.error) {
    return (
      <section className="border-border bg-bg flex flex-col items-center gap-3 rounded-2xl border px-4 py-16 text-center">
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="font-semibold">Couldn&apos;t load this order</p>
          <p className="text-text-muted text-[0.9rem]">{details.error}</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={details.retry}
            className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={onBack}
            className="border-border bg-bg text-text-muted hover:text-text cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors"
          >
            {backLabel}
          </button>
        </div>
      </section>
    )
  }

  return (
    <article className="border-border bg-bg flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1">
      <DetailsHeader
        visual={
          <HeaderTile>
            <OrdersIcon width={26} height={26} />
          </HeaderTile>
        }
        title={<>Order #{title}</>}
        status={
          <>
            {known && isCancelled(known) && !known.order_status && (
              <StatusPill label="Cancelled" tone="danger" />
            )}
            {known?.order_status && (
              <OrderStatusCell
                order={known}
                field="order"
                label={`Order: ${known.order_status_label || humanize(known.order_status)}`}
                tone={orderStatusTone(known.order_status)}
                onChange={askStatusChange}
                widthClass="w-auto"
                productStyle
              />
            )}
            {known?.financial_status && (
              <OrderStatusCell
                order={known}
                field="payment"
                label={`Payment: ${humanize(known.financial_status)}`}
                tone={financialTone(known.financial_status)}
                onChange={askStatusChange}
                widthClass="w-auto"
                productStyle
              />
            )}
            {known?.fulfillment_status && (
              <OrderStatusCell
                order={known}
                field="fulfillment"
                label={`Fulfillment: ${humanize(known.fulfillment_status)}`}
                tone={fulfillmentTone(known.fulfillment_status)}
                onChange={askStatusChange}
                widthClass="w-auto"
                productStyle
              />
            )}
            {returnStatus && (
              <StatusPill
                label={`Return: ${returnStatus.label}`}
                tone={returnStatus.tone}
              />
            )}

            {details.isRefreshing && (
              <span className="text-text-muted text-[0.72rem]" role="status">
                Updating…
              </span>
            )}
          </>
        }
        chips={
          known && (
            <>
              {created && (
                <HeaderChip icon={CalendarIcon} label="Order date">
                  <span aria-hidden="true" className="text-text-muted">
                    Order date:
                  </span>{' '}
                  {formatDateTime(created)}
                </HeaderChip>
              )}
              {(customerName || company) && (
                <HeaderChip icon={UsersIcon} label="Customer">
                  <span aria-hidden="true" className="text-text-muted">
                    Customer:
                  </span>{' '}
                  {customerName &&
                    (customerLink ? (
                      <Link
                        to={customerLink}
                        state={linkedState(customerName)}
                        title={`Open ${customerName}`}
                        className="text-accent font-semibold hover:underline"
                      >
                        {customerName}
                      </Link>
                    ) : (
                      customerName
                    ))}
                  {customerName && company && ' · '}
                  {company}
                </HeaderChip>
              )}
              {known.shop?.name && (
                <HeaderChip icon={StoreIcon} label="Store">
                  {known.shop.name}
                </HeaderChip>
              )}
              {email && (
                <HeaderChip icon={MailIcon} label="Email">
                  <span className="flex items-center gap-1.5 break-all">
                    {email}
                    <CopyButton value={email} label="Copy email" />
                  </span>
                </HeaderChip>
              )}
              {shopifyId && (
                <HeaderChip icon={BarcodeIcon} label="Shopify ID">
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="text-text-muted">
                      Shopify ID:
                    </span>
                    {shopifyId}
                    <CopyButton value={shopifyId} label="Copy Shopify ID" />
                    {shopifyAdminUrl && (
                      <a
                        href={shopifyAdminUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open order #${title} in Shopify`}
                        title="Open in Shopify"
                        className="text-text-muted hover:text-text focus-visible:outline-accent inline-flex h-5 w-5 shrink-0 items-center justify-center leading-none transition-colors focus-visible:outline-2"
                      >
                        <ShopifyIcon width={17} height={17} />
                      </a>
                    )}
                  </span>
                </HeaderChip>
              )}
            </>
          )
        }
        actions={
          order && (
            <>
              {canRefund && (
                <button
                  type="button"
                  onClick={() => openReturns({ kind: 'refund' })}
                  className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-full border px-4 py-2 text-[0.85rem] font-semibold transition-colors"
                >
                  Refund
                </button>
              )}
              {returnAccess.canManage && (
                <button
                  type="button"
                  onClick={() => openReturns({ kind: 'return' })}
                  className="bg-accent text-accent-contrast hover:bg-accent-hover cursor-pointer rounded-full border border-transparent px-4 py-2 text-[0.85rem] font-semibold transition-colors"
                >
                  Return
                </button>
              )}
            </>
          )
        }
        onBack={onBack}
        backLabel={backLabel}
      />

      {statusNotice && (
        <div className="shrink-0 px-4 pb-3 sm:px-6">
          <FormMessage tone="success">{statusNotice}</FormMessage>
        </div>
      )}
      {statusChange && known && (
        <OrderStatusDialog
          order={known}
          {...statusChange}
          onClose={() => setStatusChange(null)}
          onDone={(message) => {
            setStatusChange(null)
            setStatusNotice(message)
            // Read the order again: its totals, items and timeline may have changed too.
            details.retry()
          }}
        />
      )}

      <div
        role="tablist"
        aria-label="Order sections"
        className="border-border flex shrink-0 [scrollbar-width:none] gap-1 overflow-x-auto border-y px-2 sm:px-4 [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((item) => {
          const selected = item.id === tab
          return (
            <button
              key={item.id}
              id={`order-tab-${item.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls="order-tabpanel"
              onClick={() => (item.id === 'returns' ? openReturns() : setTab(item.id))}
              className={`-mb-px flex shrink-0 cursor-pointer items-center gap-2 border-0 border-b-2 bg-transparent px-3 py-3 text-[0.85rem] font-semibold whitespace-nowrap transition-colors ${
                selected
                  ? 'border-accent text-text'
                  : 'text-text-muted hover:text-text border-transparent'
              }`}
            >
              {item.label}
              {item.count !== undefined && (
                <span className="bg-surface text-text-muted border-border rounded-full border px-1.5 py-0.5 text-[0.68rem] font-bold">
                  {item.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div
        id="order-tabpanel"
        role="tabpanel"
        aria-labelledby={`order-tab-${tab}`}
        className={`bg-surface p-3 sm:p-5 lg:min-h-0 lg:flex-1 ${
          tab === 'activity' ? 'lg:flex lg:flex-col' : 'lg:overflow-y-auto'
        }`}
      >
        {tab === 'details' && <OrderDetailsPanel order={order} preview={preview} />}
        {tab !== 'details' && !order && <DetailSkeleton />}
        {/* A half-filled Return or Refund screen stays (hidden) while another tab is looked at. */}
        {order && (tab === 'returns' || returnScreen.kind !== 'list') && (
          <div className={tab === 'returns' ? undefined : 'hidden'}>
            <OrderReturnsPanel
              key={order.id}
              order={returnOrderOf(order, shop)}
              screen={returnScreen}
              onScreen={setReturnScreen}
              onChanged={orderChanged}
            />
          </div>
        )}
        {order && tab === 'items' && (
          <OrderItemsSummary
            items={order.line_items}
            totals={order}
            taxesIncluded={order.taxes_included}
            tip={order.total_tip}
            outstanding={order.total_outstanding}
          />
        )}
        {order && tab === 'attributes' && (
          // Keyed by the order, so an edit or a message never carries over to another one.
          <OrderNotesPanel
            key={order.id}
            order={order}
            reference={reference}
            shop={shop}
          />
        )}
        {order && tab === 'events' && <OrderTimelinePanel order={order} />}
        {order && tab === 'activity' && (
          <OrderActivityPanel
            key={order.id}
            orderId={order.id}
            shop={order.shop?.key ?? shop ?? undefined}
          />
        )}
      </div>
    </article>
  )
}
