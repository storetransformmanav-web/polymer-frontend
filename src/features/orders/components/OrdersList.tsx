import { CopyButton } from '../../../components/ui/CopyButton.tsx'
import { Highlight } from '../../../components/ui/Highlight.tsx'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLinkedState } from '../../../hooks/useLinkedState.ts'
import { Badge } from '../../../components/ui/Badge.tsx'
import {
  AlertTriangleIcon,
  EyeIcon,
  ShopifyIcon,
  SearchIcon,
} from '../../../components/ui/icons.tsx'
import { ROW_ACTION, ROW_ACTION_ICON } from '../../../components/ui/rowActions.ts'
import { ariaSort, SortButton } from '../../../components/ui/SortButton.tsx'
import { useMediaQuery } from '../../../hooks/useMediaQuery.ts'
import type { OrderListItem, OrderSort } from '../../../lib/api/endpoints.ts'
import { formatDateTime, formatPrice } from '../../../lib/format.ts'
import { firstPersonName } from '../../../lib/personName.ts'
import { formatRelativeDateTime } from '../../../lib/storeTime.ts'
import {
  ORDER_ACTIONS_COLUMN_REM,
  ORDER_NUMBER_COLUMN_REM,
  orderTableMinWidthRem,
  type OrderColumnDef,
} from '../utils/columns.ts'
import {
  customerPath,
  financialTone,
  fulfillmentTone,
  orderStatusTone,
  humanize,
  isCancelled,
  orderCustomer,
  orderLabel,
  shopifyAdminOrderUrl,
} from '../utils/format.ts'
import { OrderStatusCell, type OnStatusChange } from './OrderStatusCell.tsx'

const TH_BASE =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-3 text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase backdrop-blur'
const TH = `${TH_BASE} text-left`
const TH_RIGHT = `${TH_BASE} text-right`
const TH_CENTER = `${TH_BASE} text-center`
// No alignment here: each cell says its own (a `text-left` here would beat `text-center`).
const TD = 'overflow-hidden px-3 py-3 align-middle'
const SKELETON_ROWS = 8
// A cancelled order's text: grey with a line through it, links too. The status pills are left as
// they are, and so are the copy and View buttons.
const STRUCK = 'text-text-muted line-through [&_a]:text-text-muted'
const PILL_COLUMNS = new Set(['order_status', 'payment_status', 'fulfillment_status'])

interface OrdersListProps {
  items: OrderListItem[]
  isPending: boolean
  error: string | null
  hasFilters: boolean
  /** Rows belong to the previous query while the new one loads. */
  isStale: boolean
  /** Opens an order's details page (the eye button). */
  onOpen: (order: OrderListItem) => void
  onRetry: () => void
  onClearFilters: () => void
  /** The columns to draw between Order and Actions, in order (the Columns menu's choice). */
  columns: OrderColumnDef[]
  /** The active server sort and direction, shown by sortable table headers. */
  sort: OrderSort
  order: 'asc' | 'desc'
  /** A sortable header was clicked: sort by the column (or reverse its direction). */
  onSort: (sort: OrderSort) => void
  /** Turns the status pills into dropdowns (the Orders page, for those who may change orders). */
  onStatusChange?: OnStatusChange
}

const dateOrDash = (value: string | null | undefined) =>
  value ? formatRelativeDateTime(value) : '—'

const itemsLabel = (order: OrderListItem) =>
  `${order.items_count.toLocaleString('en-GB')} ${order.items_count === 1 ? 'item' : 'items'}`

/** The order's status pills: payment and fulfillment. */
function StatusBadges({ order }: { order: OrderListItem }) {
  return (
    <>
      <Badge tone={financialTone(order.financial_status)}>
        {humanize(order.financial_status) || '—'}
      </Badge>
      <Badge tone={fulfillmentTone(order.fulfillment_status)}>
        {humanize(order.fulfillment_status) || '—'}
      </Badge>
    </>
  )
}

const DASH = <span className="text-text-muted">—</span>

/** Plain text, cut short with the whole text on hover; a dash when there is none. */
function TextCell({ value, highlight }: { value: string; highlight?: boolean }) {
  if (!value) return DASH
  return (
    <span className="block truncate" title={value}>
      {highlight ? <Highlight text={value} /> : value}
    </span>
  )
}

/** An amount in the order's own currency; a dash when the answer has none. */
const amount = (value: string | null | undefined, order: OrderListItem) =>
  value == null || value === '' ? DASH : <>{formatPrice(value, order.currency)}</>

/** A date and time as "Today at 10:37 am"…, the full date and time on hover; a dash when empty. */
function DateCell({ value }: { value: string | null | undefined }) {
  if (!value) return DASH
  return <span title={formatDateTime(value)}>{formatRelativeDateTime(value)}</span>
}

/** What one chosen column shows for one order. */
function ColumnCell({
  column,
  order,
  linkedState,
  onStatusChange,
}: {
  column: OrderColumnDef
  order: OrderListItem
  linkedState: ReturnType<typeof useLinkedState>
  onStatusChange?: OnStatusChange
}) {
  const name = order.customer?.full_name?.trim() ?? ''
  const email = order.customer?.email?.trim() ?? ''
  switch (column.id) {
    case 'created':
      // "Today at 10:37 am" / "Yesterday at …" / "4 Nov at 10:38 am"; the full date and time on hover.
      return <DateCell value={order.shopify_created_at} />
    case 'created_by': {
      const name = firstPersonName(order.created_by_name, order.created_by)
      return name ? (
        <span className="block truncate" title={name}>
          {name}
        </span>
      ) : (
        DASH
      )
    }
    case 'customer':
      return name ? (
        // The name, with a small copy icon always visible beside it — the same button and 20px box
        // as the product name's on the Products page.
        <span className="flex min-w-0 items-center gap-1">
          {customerPath(order) ? (
            // A customer in the CRM: their name opens their details in this page.
            <Link
              to={customerPath(order) as string}
              state={linkedState(name)}
              title={`Open ${name}`}
              className="text-text hover:text-accent min-w-0 truncate font-medium hover:underline"
            >
              <Highlight text={name} />
            </Link>
          ) : (
            <span className="min-w-0 truncate" title={name}>
              <Highlight text={name} />
            </span>
          )}
          <span className="flex h-5 shrink-0 items-center">
            <CopyButton value={name} label={`Copy customer name ${name}`} />
          </span>
        </span>
      ) : (
        DASH
      )
    case 'email':
      return <TextCell value={email} highlight />
    case 'payment_status':
      return (
        <OrderStatusCell
          order={order}
          field="payment"
          label={humanize(order.financial_status) || '—'}
          tone={financialTone(order.financial_status)}
          onChange={onStatusChange}
        />
      )
    case 'fulfillment_status':
      return (
        <OrderStatusCell
          order={order}
          field="fulfillment"
          label={humanize(order.fulfillment_status) || '—'}
          tone={fulfillmentTone(order.fulfillment_status)}
          onChange={onStatusChange}
        />
      )
    case 'items':
      return <>{order.items_count.toLocaleString('en-GB')}</>
    case 'total':
      return (
        <span className="font-semibold">
          {formatPrice(order.total_price, order.currency)}
        </span>
      )
    case 'order_status': {
      // The backend's wording of it ("Open"); its raw value only when it sends no label.
      const label = order.order_status_label || humanize(order.order_status)
      return label ? (
        <OrderStatusCell
          order={order}
          field="order"
          label={label}
          tone={orderStatusTone(order.order_status)}
          onChange={onStatusChange}
        />
      ) : (
        DASH
      )
    }
    case 'store':
      return <TextCell value={order.shop?.name?.trim() ?? ''} />
    case 'channel':
      // The backend's name for the channel; its raw source only when it sends no name.
      return <TextCell value={order.channel || order.source_name || ''} />
    case 'payment_method':
      return <TextCell value={order.payment_gateway_names.map(humanize).join(', ')} />
    case 'tags':
      return <TextCell value={order.tags.join(', ')} />
    case 'products':
      return <TextCell value={order.line_items_preview.join(', ')} />
    case 'return_status':
      return <TextCell value={humanize(order.return_status)} />
    case 'delivery_status':
      return <TextCell value={humanize(order.delivery_status)} />
    case 'delivery_method':
      return <TextCell value={order.delivery_method?.trim() ?? ''} />
    case 'destination':
      return <TextCell value={order.destination?.trim() ?? ''} />
    case 'po_number':
      return <TextCell value={String(order.po_number ?? '').trim()} />
    case 'label_status':
      return <TextCell value={humanize(order.label_status)} />
    case 'phone':
      return <TextCell value={order.customer?.phone?.trim() ?? ''} />
    case 'subtotal':
      return amount(order.subtotal_price, order)
    case 'discounts':
      return amount(order.total_discounts, order)
    case 'shipping':
      return amount(order.total_shipping, order)
    case 'tax':
      return amount(order.total_tax, order)
    case 'refunded':
      return amount(order.total_refunded, order)
    case 'net_payment':
      return amount(order.net_payment, order)
    case 'updated':
      return <DateCell value={order.shopify_updated_at} />
    case 'last_updated': {
      const updatedAt = [order.last_updated_at, order.updated_at].find(
        (value): value is string =>
          typeof value === 'string' &&
          value.trim() !== '' &&
          !Number.isNaN(Date.parse(value)),
      )
      return <DateCell value={updatedAt} />
    }
    case 'last_updated_by': {
      const name = firstPersonName(
        order.last_updated_by_name,
        order.last_updated_by,
        order.updated_by_name,
        order.updated_by,
      )
      return name ? (
        <span className="block truncate" title={name}>
          {name}
        </span>
      ) : (
        DASH
      )
    }
    case 'closed':
      return <DateCell value={order.closed_at} />
    case 'cancelled':
      return <DateCell value={order.cancelled_at} />
  }
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-14 text-center text-[0.9rem]">
      {children}
    </div>
  )
}

const MESSAGE_BUTTON =
  'border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors'

/**
 * The results area: from `lg` up a table in its own scrolling box — it takes the height
 * the page gives it, scrolls up and down under a sticky header, and sideways when the
 * window is narrower than its columns — and cards below that. The table shows the order
 * number, the customer's name and email, the financial and
 * fulfillment status, the item count, the total price and a **View** (eye) button. Handles the
 * loading skeleton, error and empty states itself so the page only passes data in.
 */
export function OrdersList({
  items,
  isPending,
  error,
  hasFilters,
  isStale,
  onOpen,
  onRetry,
  onClearFilters,
  columns,
  sort,
  order,
  onSort,
  onStatusChange,
}: OrdersListProps) {
  const linkedState = useLinkedState()
  const isTable = useMediaQuery('(min-width: 1024px)')

  if (error) {
    return (
      <Message>
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="text-text font-semibold">Couldn&apos;t load orders</p>
          <p>{error}</p>
        </div>
        <button type="button" className={MESSAGE_BUTTON} onClick={onRetry}>
          Try again
        </button>
      </Message>
    )
  }

  if (!isPending && items.length === 0) {
    return (
      <Message>
        <SearchIcon width={28} height={28} />
        <div>
          <p className="text-text font-semibold">No orders found</p>
          <p>Nothing matches the current search and filters.</p>
        </div>
        {hasFilters && (
          <button type="button" className={MESSAGE_BUTTON} onClick={onClearFilters}>
            Clear all filters
          </button>
        )}
      </Message>
    )
  }

  const dim = isStale ? 'opacity-60' : ''

  if (!isTable) {
    return (
      <ul
        aria-busy={isPending || isStale}
        className={`grid grid-cols-1 gap-2.5 p-3 transition-opacity duration-150 md:grid-cols-2 ${dim}`}
      >
        {isPending && (
          <li role="status" className="sr-only">
            Loading orders…
          </li>
        )}
        {isPending
          ? Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <li
                key={index}
                aria-hidden="true"
                className="border-border bg-surface h-28 animate-pulse rounded-xl border"
              />
            ))
          : items.map((order) => (
              <li key={order.id}>
                <button
                  type="button"
                  onClick={() => onOpen(order)}
                  aria-label={`View order ${orderLabel(order)}`}
                  className="border-border bg-bg hover:border-accent flex w-full min-w-0 cursor-pointer flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors"
                >
                  {isCancelled(order) && <span className="sr-only">Cancelled order</span>}
                  <span
                    className={`flex w-full items-start justify-between gap-3 ${isCancelled(order) ? STRUCK : ''}`}
                  >
                    <span className="text-[0.88rem] font-semibold">
                      <Highlight text={orderLabel(order)} />
                    </span>
                    <span className="text-[0.88rem] font-semibold">
                      {formatPrice(order.total_price, order.currency)}
                    </span>
                  </span>
                  <span
                    className={`truncate text-[0.82rem] ${isCancelled(order) ? STRUCK : ''}`}
                  >
                    {orderCustomer(order)?.name ?? '—'}
                  </span>
                  <span
                    className={`text-text-muted text-[0.78rem] ${isCancelled(order) ? 'line-through' : ''}`}
                  >
                    {dateOrDash(order.shopify_created_at)} · {itemsLabel(order)}
                    {order.shop?.name ? ` · ${order.shop.name}` : ''}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <StatusBadges order={order} />
                  </span>
                </button>
              </li>
            ))}
      </ul>
    )
  }

  return (
    <div
      aria-busy={isPending || isStale}
      className="relative min-h-0 flex-1 overflow-auto"
    >
      <table
        style={{ minWidth: `${orderTableMinWidthRem(columns)}rem` }}
        className={`w-full table-fixed border-collapse text-[0.85rem] transition-opacity duration-150 ${dim}`}
      >
        <thead>
          <tr>
            <th
              className={TH}
              style={{ width: `${ORDER_NUMBER_COLUMN_REM}rem` }}
              aria-sort={ariaSort(sort === 'name', order)}
            >
              <SortButton
                label="Order"
                active={sort === 'name'}
                order={order}
                onClick={() => onSort('name')}
              />
            </th>
            {columns.map((column) => (
              <th
                key={column.id}
                style={{ width: `${column.width}rem` }}
                className={
                  column.align === 'right'
                    ? TH_RIGHT
                    : column.align === 'center'
                      ? TH_CENTER
                      : TH
                }
                aria-sort={
                  column.sort ? ariaSort(sort === column.sort, order) : undefined
                }
              >
                {column.sort ? (
                  <SortButton
                    label={column.label}
                    active={sort === column.sort}
                    order={order}
                    onClick={() => {
                      if (column.sort) onSort(column.sort)
                    }}
                  />
                ) : (
                  column.label
                )}
              </th>
            ))}
            <th className={TH_CENTER} style={{ width: `${ORDER_ACTIONS_COLUMN_REM}rem` }}>
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {isPending && (
            <tr className="sr-only">
              <td role="status">Loading orders…</td>
            </tr>
          )}
          {isPending
            ? Array.from({ length: SKELETON_ROWS }, (_, row) => (
                <tr key={row} aria-hidden="true" className="border-border border-b">
                  {Array.from({ length: columns.length + 2 }, (_, cell) => (
                    <td key={cell} className={TD}>
                      <div className="bg-border/70 h-4 w-full max-w-24 animate-pulse rounded" />
                    </td>
                  ))}
                </tr>
              ))
            : items.map((order) => (
                <tr
                  key={order.id}
                  className="border-border even:bg-surface hover:bg-accent-tint/60 border-b transition-colors"
                  title={
                    isCancelled(order)
                      ? order.cancel_reason_label
                        ? `Cancelled: ${order.cancel_reason_label}`
                        : 'Cancelled order'
                      : undefined
                  }
                >
                  <td className={TD}>
                    {isCancelled(order) && (
                      <span className="sr-only">Cancelled order</span>
                    )}
                    <div className="flex min-w-0 items-center gap-1.5">
                      {/* The order number opens the order, like the eye button does. */}
                      <button
                        type="button"
                        title={`Open order ${orderLabel(order)}`}
                        onClick={() => onOpen(order)}
                        className={`hover:text-accent block min-w-0 cursor-pointer truncate border-none bg-transparent p-0 text-left font-semibold hover:underline ${
                          isCancelled(order)
                            ? 'text-text-muted line-through'
                            : 'text-text'
                        }`}
                      >
                        <Highlight text={orderLabel(order)} />
                      </button>
                      {/* Opens the order in the Shopify admin, in a new tab (not in the CRM). */}
                      {(() => {
                        const shopifyUrl = shopifyAdminOrderUrl(
                          order.shop,
                          order.shopify_id,
                        )
                        return shopifyUrl ? (
                          <a
                            href={shopifyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open order ${orderLabel(order)} in Shopify`}
                            title="Open in Shopify"
                            className="text-text-muted hover:text-text focus-visible:outline-accent inline-flex h-5 w-5 shrink-0 items-center justify-center leading-none transition-colors focus-visible:outline-2"
                          >
                            <ShopifyIcon width={17} height={17} />
                          </a>
                        ) : null
                      })()}
                    </div>
                  </td>
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      className={`${TD} whitespace-nowrap ${
                        isCancelled(order) && !PILL_COLUMNS.has(column.id) ? STRUCK : ''
                      } ${
                        column.align === 'right'
                          ? 'text-right tabular-nums'
                          : column.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      }`}
                    >
                      <ColumnCell
                        column={column}
                        order={order}
                        linkedState={linkedState}
                        onStatusChange={onStatusChange}
                      />
                    </td>
                  ))}
                  <td className={`${TD} text-center`}>
                    <button
                      type="button"
                      aria-label={`View order ${orderLabel(order)}`}
                      title="View"
                      onClick={() => onOpen(order)}
                      className={ROW_ACTION}
                    >
                      <EyeIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
                    </button>
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}
