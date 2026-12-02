import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import {
  ActivityIcon,
  BarChartIcon,
  BoxesIcon,
  CalendarIcon,
  ClockIcon,
  GripIcon,
  type IconProps,
} from '../../../components/ui/icons.tsx'
import type { ProductOrdersTarget } from '../../orders/index.ts'
import type {
  OutOfStockProduct,
  SalesOverview,
  SalesOverviewParams,
  SoldProduct,
  UnsoldProduct,
} from '../../../lib/api/salesOverview.ts'
import { formatPrice } from '../../../lib/format.ts'
import { safeUrl } from '../../../lib/safeUrl.ts'
import { useCardOrder } from '../hooks/useCardOrder.ts'
import { useFullSalesLists } from '../hooks/useFullSalesLists.ts'
import { moveCard } from '../utils/cardOrder.ts'
import { formatCount, formatDayShort } from '../utils/format.ts'
import { InfoTip } from '../../../components/ui/InfoTip.tsx'
import { CARD } from './AnalyticsCard.tsx'

const TH = 'bg-table-head px-2.5 py-2 text-center align-middle'
const TH_LEFT = 'bg-table-head py-2 pr-2.5 pl-4 text-left align-middle'
const TD = 'px-2.5 py-1.5 text-center align-middle tabular-nums'
const ROW = 'border-border hover:bg-accent-tint/60 border-b last:border-b-0'

type ListKey =
  'top_products' | 'out_of_stock_products' | 'unsold_products' | 'low_products'

/** Each list's own card: its name, icon and colour (the heading and counts come from the answer). */
const LISTS: Record<
  ListKey,
  { title: string; icon: ComponentType<IconProps>; tone: string }
> = {
  top_products: {
    title: 'Top sellers',
    icon: BarChartIcon,
    tone: 'bg-accent-tint text-accent',
  },
  out_of_stock_products: {
    title: 'Out of stock',
    icon: BoxesIcon,
    tone: 'bg-danger-bg text-danger',
  },
  unsold_products: {
    title: 'Active, not selling',
    icon: ClockIcon,
    tone: 'bg-info-bg text-info',
  },
  low_products: {
    title: 'Low sellers',
    icon: ActivityIcon,
    tone: 'bg-warning-bg text-warning',
  },
}
const DEFAULT_ORDER = Object.keys(LISTS) as ListKey[]
const isListKey = (key: string): key is ListKey => key in LISTS

/**
 * The lists to show and their order: the answer's `sections` when it sends them, else the default
 * order. Out of stock is left out of an answer that has nothing about it (an older backend).
 */
function listKeys(overview: SalesOverview): ListKey[] {
  const named = overview.sections
    .map((section) => section.key)
    .filter(
      (key, index, all): key is ListKey => isListKey(key) && all.indexOf(key) === index,
    )
  const hasOutOfStock =
    overview.sections.some((section) => section.key === 'out_of_stock_products') ||
    typeof overview.levels.out_of_stock === 'number' ||
    overview.out_of_stock_products.length > 0
  return [
    ...named,
    ...DEFAULT_ORDER.filter(
      (key) => !named.includes(key) && (key !== 'out_of_stock_products' || hasOutOfStock),
    ),
  ]
}

/** What every list's row has: the answer's product, whichever list it came from. */
interface RowProduct {
  id: string
  title: string
  image_url?: string | null
  /** Its share of the period's revenue, in percent (the backend's own figure). */
  share_percent?: number | null
  total_inventory?: number | null
  units_sold?: number | null
  orders?: number | null
  revenue?: number | null
  last_sold_on?: string | null
  label?: string | null
  level?: string | null
  is_new?: boolean | null
}

/**
 * A product's cell in every list: its thumbnail, its name (opens its details), the backend's label
 * and a "New" mark. In Out of stock a subtle red badge says there is none left; in Low sellers an
 * amber badge says what it is (the label, else "Low seller").
 */
function ProductCell({
  product,
  onShowProduct,
  outOfStock = false,
  lowSeller = false,
}: {
  product: RowProduct
  onShowProduct: (id: string) => void
  outOfStock?: boolean
  lowSeller?: boolean
}) {
  const picture = safeUrl(product.image_url)
  const label = product.label || (lowSeller ? 'Low seller' : null)
  const amber = lowSeller || product.level?.toLowerCase() === 'low'
  return (
    <td className="py-1.5 pr-2.5 pl-4 align-middle">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className="bg-surface flex h-9 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md"
        >
          {picture && (
            <img
              src={picture}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          )}
        </span>
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => onShowProduct(product.id)}
            title={product.title}
            className="text-text hover:text-accent line-clamp-2 max-w-full cursor-pointer border-none bg-transparent p-0 text-left text-[0.88rem] leading-snug font-semibold hover:underline"
          >
            {product.title}
          </button>
          {(outOfStock || label || product.is_new) && (
            <span className="mt-0.5 flex flex-wrap gap-1.5">
              {outOfStock && (
                <span className="bg-danger-bg text-danger inline-block rounded-md px-1.5 py-px text-[0.72rem] font-bold">
                  0 in stock
                </span>
              )}
              {product.is_new && (
                <span className="bg-info-bg text-info inline-block rounded-md px-1.5 py-px text-[0.72rem] font-bold">
                  New
                </span>
              )}
              {label && (
                <span
                  className={`inline-block rounded-md px-1.5 py-px text-[0.72rem] font-bold ${
                    amber ? 'bg-warning-bg text-warning' : 'bg-accent-tint text-text'
                  }`}
                >
                  {label}
                </span>
              )}
            </span>
          )}
        </div>
      </div>
    </td>
  )
}

/** Its share of the period's revenue: the percent and a thin bar (a dash when there is none). */
function ShareCell({ value }: { value: number | null | undefined }) {
  if (value == null) return <td className={TD}>—</td>
  return (
    <td className={TD}>
      <span className="inline-flex min-w-16 flex-col items-center gap-1">
        <span className="font-semibold">
          {value.toLocaleString('en-GB', { maximumFractionDigits: 1 })}%
        </span>
        <span
          aria-hidden="true"
          className="bg-accent-tint h-1 w-14 overflow-hidden rounded-full"
        >
          <span
            className="bg-accent block h-full rounded-full"
            style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
          />
        </span>
      </span>
    </td>
  )
}

/**
 * The orders a product's order count stands for: the answer's own dates and cancelled choice
 * (`orders_filter`; the period's dates when it sends none, so the dates always go along). They are
 * shown in place on this page, not on another one.
 */
function ordersTarget(
  product: { id: string; title: string },
  overview: SalesOverview,
  shop: string | undefined,
): ProductOrdersTarget {
  const filter = overview.orders_filter
  return {
    productId: product.id,
    title: product.title,
    from: filter?.from || overview.period.date_from || undefined,
    to: filter?.to || overview.period.date_to || undefined,
    cancelled: filter?.cancelled ?? false,
    shop,
  }
}

/** The stock in a pill: red when there is none. */
function StockCell({ value }: { value: number | null | undefined }) {
  return (
    <td className="px-2.5 py-2.5 text-center align-middle">
      {value == null ? (
        '—'
      ) : (
        <span
          className={`inline-block min-w-10 rounded-full px-3 py-0.5 text-[0.88rem] font-bold tabular-nums ${
            value > 0 ? 'bg-accent-tint text-accent' : 'bg-danger-bg text-danger'
          }`}
        >
          {formatCount(value)}
        </span>
      )}
    </td>
  )
}

function LastSoldCell({ day }: { day: string | null | undefined }) {
  return (
    <td className={`${TD} whitespace-nowrap`}>
      <span className="inline-flex items-center justify-center gap-2">
        <CalendarIcon width={15} height={15} className="text-text-muted" />
        {day ? formatDayShort(day) : 'Never'}
      </span>
    </td>
  )
}

interface ListState<T> {
  /** The rows to draw. */
  rows: T[]
  open: boolean
  /** The longer list is still on its way. */
  loading: boolean
  error: string | null
  retry: () => void
  toggle: () => void
}

/**
 * One list's rows: those of the page's answer, or — after "View all" — as many as the
 * report gives (asked for then). The short rows stay on screen while that loads.
 */
function useList<T>(
  params: SalesOverviewParams,
  short: T[],
  pick: (overview: SalesOverview) => T[],
): ListState<T> {
  const [open, setOpen] = useState(false)
  const full = useFullSalesLists(params, open)
  const longer = open && full.overview ? pick(full.overview) : null
  return {
    rows: longer ?? short,
    open,
    loading: open && !full.overview && !full.error,
    error: open ? full.error : null,
    retry: full.retry,
    toggle: () => setOpen((current) => !current),
  }
}

/**
 * One list as a card of its own: the icon and heading with its count, "View all N", the table
 * (scrolling inside the card under a sticky heading) and the lines under it.
 */
function ListCard({
  handle,
  listKey,
  title,
  info,
  total,
  list,
  empty,
  note,
  head,
  tableClass,
  children,
}: {
  /** The grip that moves the card (drag it, or use the arrow keys). */
  handle: ReactNode
  listKey: ListKey
  title: string
  /** What the list holds, from the backend's `sections`: a small (i) beside the title shows it on hover. */
  info?: string | null
  /** How many products are in this group altogether. */
  total: number
  list: ListState<RowProduct>
  empty: string
  note?: ReactNode
  head: ReactNode
  tableClass: string
  children: ReactNode
}) {
  const { icon: Icon, tone } = LISTS[listKey]
  const shown = list.rows.length
  // The report stops at its own limit, which can be fewer than the group holds.
  const cut = list.open && !list.loading && !list.error && shown < total

  return (
    <section
      aria-label={title}
      className={`${CARD} flex w-full min-w-0 flex-col overflow-clip`}
    >
      <header className="flex flex-wrap items-center gap-3 px-4 pt-3.5 pb-3">
        {handle}
        <span
          aria-hidden="true"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tone}`}
        >
          <Icon width={20} height={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-text m-0 flex items-center gap-2 text-[1.02rem] leading-tight font-bold">
            {title}
            {info && <InfoTip label={title} text={info} />}
            <span
              className={`rounded-full px-2.5 py-px text-[0.8rem] font-bold tabular-nums ${tone}`}
            >
              {formatCount(total)}
            </span>
          </h2>
          <p className="text-text-muted m-0 mt-0.5 text-[0.78rem]">
            {shown > 0 ? `Showing ${formatCount(shown)} of ${formatCount(total)}` : ' '}
          </p>
        </div>
        {(list.open || total > shown) && (
          <button
            type="button"
            aria-expanded={list.open}
            onClick={list.toggle}
            className="border-border-strong text-accent-hover hover:border-accent hover:bg-accent-tint/60 bg-bg cursor-pointer rounded-lg border px-3.5 py-1.5 text-[0.84rem] font-semibold transition-colors"
          >
            {list.open ? 'Show less' : `View All ${formatCount(total)}`}
          </button>
        )}
      </header>

      {shown === 0 ? (
        <p className="text-text-muted border-border m-0 border-t px-4 py-10 text-center text-[0.9rem]">
          {empty}
        </p>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label={`${title}, scrollable list`}
          className={`border-border relative min-h-0 overflow-auto border-t ${
            list.open ? 'max-h-[26rem]' : 'max-h-[18rem]'
          }`}
        >
          <table
            className={`w-full table-fixed border-collapse text-[0.88rem] ${tableClass}`}
          >
            <thead className="text-text sticky top-0 z-[1] text-[0.84rem] font-bold">
              {head}
            </thead>
            <tbody>{children}</tbody>
          </table>
        </div>
      )}

      <div
        role="status"
        className="text-text-muted flex shrink-0 flex-col gap-1 px-4 py-2 text-[0.84rem] empty:hidden"
      >
        {list.loading && <p className="m-0">Loading the full list…</p>}
        {list.error && (
          <p className="text-danger m-0">
            {list.error}{' '}
            <button
              type="button"
              onClick={list.retry}
              className="text-accent cursor-pointer border-none bg-transparent p-0 font-semibold underline"
            >
              Try again
            </button>
          </p>
        )}
        {cut && (
          <p className="m-0">
            Showing {formatCount(shown)} of {formatCount(total)}: the most the report
            returns.
          </p>
        )}
        {shown > 0 && note && <p className="m-0">{note}</p>}
      </div>
    </section>
  )
}

/**
 * The product lists under the chart, as **four cards of their own** — top sellers, out of stock,
 * active products that sold nothing and low sellers, in the order the answer's `sections` give, two
 * across from a wide page and one under another below that. Each card has its own heading, count,
 * "View all" and columns; a title shows the product's details and an order count its orders, both
 * in place on this page.
 */
export function SalesLists({
  overview,
  params,
  onShowOrders,
  onShowProduct,
  className = '',
}: {
  /** An order count was pressed: show that product's orders (the page does it, in place). */
  onShowOrders: (target: ProductOrdersTarget) => void
  /** A product's name was pressed: show its details (the page does it, in place). */
  onShowProduct: (id: string) => void
  /** Sizing from the page. */
  className?: string
  overview: SalesOverview
  /** What the page asked with, so "View all" asks about the same period and store. */
  params: SalesOverviewParams
}) {
  const { currency, levels } = overview
  const top = useList<SoldProduct>(params, overview.top_products, (o) => o.top_products)
  const low = useList<SoldProduct>(params, overview.low_products, (o) => o.low_products)
  const outOfStock = useList<OutOfStockProduct>(
    params,
    overview.out_of_stock_products,
    (o) => o.out_of_stock_products,
  )
  const activeOnly = (products: UnsoldProduct[]) =>
    products.filter(
      (product) => !product.status || product.status.toUpperCase() === 'ACTIVE',
    )
  const unsold = useList<UnsoldProduct>(
    params,
    activeOnly(overview.unsold_products),
    (o) => activeOnly(o.unsold_products),
  )

  const keys = listKeys(overview)
  const { order, move } = useCardOrder(keys)
  const section = (key: ListKey) => overview.sections.find((item) => item.key === key)
  const titleOf = (key: ListKey) => section(key)?.title || LISTS[key].title
  const totals: Record<ListKey, number> = {
    top_products: section('top_products')?.count ?? levels.top,
    out_of_stock_products:
      section('out_of_stock_products')?.count ??
      levels.out_of_stock ??
      overview.out_of_stock_products.length,
    unsold_products:
      section('unsold_products')?.count ?? levels.none_active ?? levels.none,
    low_products: section('low_products')?.count ?? levels.low,
  }

  // --- Moving the cards: drag the grip (mouse, finger or pen) onto another card, or focus it and
  // use the arrow keys. The new place is kept on this browser.
  const base = useId()
  const gripId = (key: ListKey) => `${base}-grip-${key}`
  const [drag, setDrag] = useState<{ from: ListKey; over: ListKey } | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const refocus = useRef<ListKey | null>(null)

  // After a key press moves a card, its grip is back in the page: keep the focus on it.
  useEffect(() => {
    if (!refocus.current) return
    document.getElementById(`${base}-grip-${refocus.current}`)?.focus()
    refocus.current = null
  }, [order, base])

  function place(key: ListKey, target: ListKey) {
    move(key, target)
    const at = moveCard(order, key, target).indexOf(key) + 1
    setAnnouncement(`${titleOf(key)} moved to place ${at} of ${order.length}.`)
  }

  function cardUnder(event: PointerEvent): ListKey | null {
    const found = document
      .elementFromPoint?.(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-card-key]')?.dataset.cardKey
    return found && isListKey(found) ? found : null
  }

  function gripFor(key: ListKey) {
    return (
      <button
        type="button"
        id={gripId(key)}
        aria-label={`Move the ${titleOf(key)} card`}
        title="Drag to move this card, or use the arrow keys"
        onPointerDown={(event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return
          event.currentTarget.setPointerCapture?.(event.pointerId)
          setDrag({ from: key, over: key })
        }}
        onPointerMove={(event) => {
          if (!drag || drag.from !== key) return
          const over = cardUnder(event)
          if (over && over !== drag.over) setDrag({ from: key, over })
        }}
        onPointerUp={() => {
          if (!drag || drag.from !== key) return
          const { over } = drag
          setDrag(null)
          if (over !== key) place(key, over)
        }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key === 'Escape') return setDrag(null)
          const delta =
            event.key === 'ArrowUp' || event.key === 'ArrowLeft'
              ? -1
              : event.key === 'ArrowDown' || event.key === 'ArrowRight'
                ? 1
                : 0
          if (!delta) return
          event.preventDefault()
          const target = order[order.indexOf(key) + delta]
          if (!target) return
          refocus.current = key
          place(key, target)
        }}
        className="text-text-muted hover:text-text hover:bg-surface -ml-2 flex h-9 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-md border-none bg-transparent p-0 active:cursor-grabbing"
      >
        <GripIcon width={16} height={16} />
      </button>
    )
  }

  const hasFree = low.rows.some((product) => product.revenue === 0)
  const mostStockFirst = unsold.rows.every(
    (product, index) =>
      index === 0 ||
      (unsold.rows[index - 1].total_inventory ?? 0) >= (product.total_inventory ?? 0),
  )

  const head = (columns: [label: string, width: string][]) => (
    <tr>
      <th scope="col" className={TH_LEFT}>
        Product
      </th>
      {columns.map(([label, width]) => (
        <th key={label} scope="col" className={`${TH} ${width}`}>
          {label}
        </th>
      ))}
    </tr>
  )
  const INVENTORY: [string, string] = ['Inventory', 'w-24']
  const UNITS: [string, string] = ['Units Sold', 'w-24']
  const ORDERS: [string, string] = ['Orders', 'w-20']
  const REVENUE: [string, string] = ['Revenue', 'w-28']
  const LAST_SOLD: [string, string] = ['Last Sold', 'w-32']

  // The cells the lists share.
  const unitsCell = (product: RowProduct) => (
    <td className={TD}>{formatCount(product.units_sold ?? 0)}</td>
  )
  /** The order count: a button that shows that product's orders in place. */
  const ordersCell = (product: RowProduct) => (
    <td className={TD}>
      <button
        type="button"
        onClick={() => onShowOrders(ordersTarget(product, overview, params.shop))}
        title="Show this product's orders"
        className="text-accent cursor-pointer border-none bg-transparent p-0 font-semibold tabular-nums hover:underline"
      >
        {formatCount(product.orders ?? 0)}
      </button>
    </td>
  )
  const revenueCell = (product: RowProduct) => (
    <td className={`${TD} font-semibold`}>
      {product.revenue == null ? '—' : formatPrice(product.revenue, currency)}
    </td>
  )

  // Top sellers: Product, Inventory, Units Sold, Orders, Revenue, Sales Share.
  const topHead = head([INVENTORY, UNITS, ORDERS, REVENUE, ['Sales Share', 'w-28']])
  const topRow = (product: RowProduct) => (
    <tr key={product.id} className={ROW}>
      <ProductCell product={product} onShowProduct={onShowProduct} />
      <StockCell value={product.total_inventory} />
      {unitsCell(product)}
      {ordersCell(product)}
      {revenueCell(product)}
      <ShareCell value={product.share_percent} />
    </tr>
  )

  // Out of stock: Product (with a red badge), Units Sold, Orders, Revenue, Last Sold.
  const outHead = head([UNITS, ORDERS, REVENUE, LAST_SOLD])
  const outRow = (product: RowProduct) => (
    <tr key={product.id} className={ROW}>
      <ProductCell product={product} onShowProduct={onShowProduct} outOfStock />
      {unitsCell(product)}
      {ordersCell(product)}
      {revenueCell(product)}
      <LastSoldCell day={product.last_sold_on} />
    </tr>
  )

  // Active, not selling: Product, Inventory, Last Sold ("Never" when it has not sold).
  const unsoldHead = head([
    ['Inventory', 'w-28'],
    ['Last Sold', 'w-36'],
  ])
  const unsoldRow = (product: RowProduct) => (
    <tr key={product.id} className={ROW}>
      <ProductCell product={product} onShowProduct={onShowProduct} />
      <StockCell value={product.total_inventory} />
      <LastSoldCell day={product.last_sold_on} />
    </tr>
  )

  // Low sellers: Product (with an amber badge), Inventory, Units Sold, Orders, Revenue, Last Sold.
  const lowHead = head([INVENTORY, UNITS, ORDERS, REVENUE, LAST_SOLD])
  const lowRow = (product: RowProduct) => (
    <tr key={product.id} className={ROW}>
      <ProductCell product={product} onShowProduct={onShowProduct} lowSeller />
      <StockCell value={product.total_inventory} />
      {unitsCell(product)}
      {ordersCell(product)}
      {revenueCell(product)}
      <LastSoldCell day={product.last_sold_on} />
    </tr>
  )

  const card = (key: ListKey) => {
    const common = {
      handle: gripFor(key),
      listKey: key,
      title: titleOf(key),
      info: section(key)?.info,
      total: totals[key],
    }
    switch (key) {
      case 'top_products':
        return (
          <ListCard
            {...common}
            list={top}
            empty="Nothing sold in this period."
            tableClass="min-w-[38rem]"
            head={topHead}
          >
            {top.rows.map(topRow)}
          </ListCard>
        )
      case 'out_of_stock_products':
        return (
          <ListCard
            {...common}
            list={outOfStock}
            empty="No active product is out of stock."
            tableClass="min-w-[34rem]"
            head={outHead}
          >
            {outOfStock.rows.map(outRow)}
          </ListCard>
        )
      case 'unsold_products':
        return (
          <ListCard
            {...common}
            list={unsold}
            empty="Every active product sold something in this period."
            note={
              mostStockFirst && unsold.rows.length > 1
                ? 'Most stock first: money sitting on the shelves. A product marked New may simply not have sold yet.'
                : undefined
            }
            tableClass="min-w-[24rem]"
            head={unsoldHead}
          >
            {unsold.rows.map(unsoldRow)}
          </ListCard>
        )
      case 'low_products':
        return (
          <ListCard
            {...common}
            list={low}
            empty="No low sellers in this period."
            note={
              hasFree
                ? `Rows at ${formatPrice(0, currency)} sold units but brought in no revenue.`
                : undefined
            }
            tableClass="min-w-[38rem]"
            head={lowHead}
          >
            {low.rows.map(lowRow)}
          </ListCard>
        )
    }
  }

  return (
    <section
      aria-label="Product performance overview"
      className={`@container flex flex-col gap-2 ${className}`}
    >
      <h2 className="text-text m-0 text-[1.05rem] font-bold">
        Product Performance Overview
      </h2>
      <div
        aria-label="Product lists"
        role="group"
        // Two cards to a row from a medium width, one under another below that.
        className="relative grid grid-cols-1 items-stretch gap-3 @[40rem]:grid-cols-2"
      >
        {order.map((key) => (
          <div
            key={key}
            data-card-key={key}
            className={`flex min-w-0 rounded-[14px] transition duration-150 ${
              drag ? 'select-none' : ''
            } ${drag?.from === key ? 'scale-[0.985] opacity-50' : ''} ${
              drag && drag.over === key && drag.from !== key
                ? 'ring-accent ring-2 ring-offset-2'
                : ''
            }`}
          >
            {card(key)}
          </div>
        ))}
        <p role="status" className="sr-only">
          {announcement}
        </p>
      </div>
    </section>
  )
}
