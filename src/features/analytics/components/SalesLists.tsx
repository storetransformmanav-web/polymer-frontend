import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BarChartIcon, CalendarIcon, ImageIcon } from '../../../components/ui/icons.tsx'
import type {
  OutOfStockProduct,
  SalesOverview,
  SalesOverviewParams,
  SalesProduct,
  SoldProduct,
} from '../../../lib/api/salesOverview.ts'
import { formatPrice } from '../../../lib/format.ts'
import { safeUrl } from '../../../lib/safeUrl.ts'
import { useFullSalesLists } from '../hooks/useFullSalesLists.ts'
import { formatCount, formatDayShort } from '../utils/format.ts'
import { CARD } from './AnalyticsCard.tsx'

const TH_BASE = 'bg-table-head px-2.5 py-2'
const TH = `${TH_BASE} text-right`
const TH_LEFT = `${TH_BASE} text-left`
const TD = 'px-2.5 py-1.5 text-right align-middle tabular-nums'
const ROW = 'border-border hover:bg-accent-tint/60 border-b last:border-b-0'

type TabKey =
  'top_products' | 'out_of_stock_products' | 'unsold_products' | 'low_products'

/** The order the lists come in when the answer does not name one, with their dots and names. */
const TABS: Record<TabKey, { title: string; dot: string }> = {
  top_products: { title: 'Top sellers', dot: 'bg-accent' },
  out_of_stock_products: { title: 'Out of stock', dot: 'bg-danger' },
  unsold_products: { title: 'Active, not selling', dot: 'bg-text-muted' },
  low_products: { title: 'Low sellers', dot: 'bg-warning' },
}
const DEFAULT_ORDER = Object.keys(TABS) as TabKey[]
const isTabKey = (key: string): key is TabKey => key in TABS

/**
 * The lists to show and their order: the answer's `sections` when it sends them, else the default
 * order. Out of stock is left out of an answer that has nothing about it (an older backend).
 */
function tabKeys(overview: SalesOverview): TabKey[] {
  const named = overview.sections
    .map((section) => section.key)
    .filter(
      (key, index, all): key is TabKey => isTabKey(key) && all.indexOf(key) === index,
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

function ProductName({ product }: { product: SalesProduct }) {
  return (
    <Link
      to={`/products/${encodeURIComponent(product.id)}`}
      title={product.title}
      className="text-text hover:text-accent block truncate font-semibold no-underline hover:underline"
    >
      {product.title}
    </Link>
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

/** The open tab's content: "View all N", the table and the lines under it. */
function ListPanel<T>({
  title,
  total,
  list,
  empty,
  note,
  head,
  tableClass = '',
  children,
}: {
  title: string
  /** How many products are in this group altogether. */
  total: number
  list: ListState<T>
  empty: string
  note?: ReactNode
  head: ReactNode
  tableClass?: string
  children: ReactNode
}) {
  const shown = list.rows.length
  // The report stops at its own limit, which can be fewer than the group holds.
  const cut = list.open && !list.loading && !list.error && shown < total

  return (
    <>
      {(list.open || total > shown) && (
        <div className="flex shrink-0 justify-end px-4 pb-2">
          <button
            type="button"
            aria-expanded={list.open}
            onClick={list.toggle}
            className="text-accent cursor-pointer border-none bg-transparent p-0 text-[0.8rem] font-semibold underline underline-offset-2"
          >
            {list.open ? 'Show less' : `View all ${formatCount(total)}`}
          </button>
        </div>
      )}

      {shown === 0 ? (
        <p className="text-text-muted border-border m-0 border-t px-4 py-8 text-center text-[0.82rem]">
          {empty}
        </p>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label={`${title}, scrollable list`}
          // From xl the card has the height the window leaves, so the table scrolls in this box
          // under its sticky heading and the page itself does not scroll.
          className="relative max-h-[26rem] min-h-0 flex-1 overflow-auto xl:max-h-none"
        >
          <table
            className={`w-full table-fixed border-collapse text-[0.8rem] ${tableClass}`}
          >
            <thead className="text-text sticky top-0 z-[1] text-[0.68rem] font-bold uppercase">
              {head}
            </thead>
            <tbody>{children}</tbody>
          </table>
        </div>
      )}

      <div
        role="status"
        className="text-text-muted flex shrink-0 flex-col gap-1 px-4 py-2 text-[0.74rem] empty:hidden"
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
    </>
  )
}

/**
 * The product lists under the chart, as the tabs of one card: the top sellers (each with its share
 * of the revenue), the out-of-stock products (what they sold in the period and, so a product that
 * sold out still shows its demand, in the last days), the low sellers and the active products that
 * sold nothing. Every row, title and count is the answer's, in the order it sent them.
 */
export function SalesLists({
  overview,
  params,
  className = '',
}: {
  /** Sizing from the page (the height it leaves for the card). */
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
  const activeOnly = (products: SalesProduct[]) =>
    products.filter(
      (product) => !product.status || product.status.toUpperCase() === 'ACTIVE',
    )
  const unsold = useList<SalesProduct>(
    params,
    activeOnly(overview.unsold_products),
    (o) => activeOnly(o.unsold_products),
  )

  const keys = tabKeys(overview)
  // The list that matters first when something is out of stock; else the first one.
  const [chosen, setChosen] = useState<TabKey>(
    keys.includes('out_of_stock_products') ? 'out_of_stock_products' : keys[0],
  )
  const current = keys.includes(chosen) ? chosen : keys[0]
  const base = useId()
  const tabId = (key: TabKey) => `${base}-tab-${key}`
  const panelId = `${base}-panel`

  const section = (key: TabKey) => overview.sections.find((item) => item.key === key)
  const titleOf = (key: TabKey) => section(key)?.title || TABS[key].title
  const totals: Record<TabKey, number> = {
    top_products: section('top_products')?.count ?? levels.top,
    out_of_stock_products:
      section('out_of_stock_products')?.count ??
      levels.out_of_stock ??
      overview.out_of_stock_products.length,
    unsold_products:
      section('unsold_products')?.count ?? levels.none_active ?? levels.none,
    low_products: section('low_products')?.count ?? levels.low,
  }

  function onTabKeys(event: KeyboardEvent) {
    const at = keys.indexOf(current)
    const next =
      event.key === 'ArrowRight'
        ? (at + 1) % keys.length
        : event.key === 'ArrowLeft'
          ? (at - 1 + keys.length) % keys.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? keys.length - 1
              : -1
    if (next < 0) return
    event.preventDefault()
    setChosen(keys[next])
    document.getElementById(tabId(keys[next]))?.focus()
  }

  // A bar is as long as its share of revenue next to the biggest share shown.
  const biggest = Math.max(0, ...top.rows.map((product) => product.share_percent ?? 0))
  const hasFree = low.rows.some((product) => product.revenue === 0)
  const mostStockFirst = unsold.rows.every(
    (product, index) =>
      index === 0 ||
      (unsold.rows[index - 1].total_inventory ?? 0) >= (product.total_inventory ?? 0),
  )
  const recentDays = outOfStock.rows.find((product) => product.recent_days)?.recent_days

  const panel = (key: TabKey) => {
    switch (key) {
      case 'top_products':
        return (
          <ListPanel
            title={titleOf(key)}
            total={totals[key]}
            list={top}
            empty="Nothing sold in this period."
            head={
              <tr>
                <th scope="col" className={`${TH_LEFT} pl-4`}>
                  Product
                </th>
                <th scope="col" className={`${TH} w-16`}>
                  Units
                </th>
                <th scope="col" className={`${TH} w-28 pr-4`}>
                  Revenue
                </th>
              </tr>
            }
          >
            {top.rows.map((product) => (
              <tr key={product.id} className={ROW}>
                <td className="py-1.5 pr-2.5 pl-4 align-middle">
                  <ProductName product={product} />
                  {typeof product.share_percent === 'number' && (
                    <span className="mt-0.5 flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="bg-surface border-border relative h-1.5 min-w-0 flex-1 overflow-hidden rounded-full border"
                      >
                        <span
                          className="bg-accent absolute inset-y-0 left-0 rounded-full"
                          style={{
                            width: `${biggest > 0 ? (product.share_percent / biggest) * 100 : 0}%`,
                          }}
                        />
                      </span>
                      <span className="text-text-muted shrink-0 text-[0.72rem]">
                        {product.share_percent.toLocaleString('en-GB', {
                          maximumFractionDigits: 1,
                        })}
                        % of revenue
                      </span>
                    </span>
                  )}
                </td>
                <td className={TD}>{formatCount(product.units_sold)}</td>
                <td className={`${TD} pr-4 font-bold`}>
                  {formatPrice(product.revenue, currency)}
                </td>
              </tr>
            ))}
          </ListPanel>
        )

      case 'out_of_stock_products':
        return (
          <ListPanel
            title={titleOf(key)}
            total={totals[key]}
            list={outOfStock}
            empty="No active product is out of stock."
            tableClass="min-w-[56rem]"
            head={
              <>
                <tr>
                  <th scope="col" rowSpan={2} className={`${TH_LEFT} pl-4 align-middle`}>
                    Product
                  </th>
                  <th
                    scope="col"
                    rowSpan={2}
                    className={`${TH} w-28 text-center align-middle`}
                  >
                    Inventory
                  </th>
                  <th
                    scope="col"
                    rowSpan={2}
                    className={`${TH} w-24 text-center align-middle`}
                  >
                    Units Sold
                  </th>
                  <th
                    scope="col"
                    rowSpan={2}
                    className={`${TH} w-20 text-center align-middle`}
                  >
                    Orders
                  </th>
                  <th
                    scope="col"
                    rowSpan={2}
                    className={`${TH} w-28 text-center align-middle`}
                  >
                    Revenue
                  </th>
                  <th
                    scope="colgroup"
                    colSpan={2}
                    className="bg-accent/25 text-text px-2.5 py-2 text-center"
                  >
                    {recentDays ? `Recent (Last ${recentDays} Days)` : 'Recent'}
                  </th>
                  <th
                    scope="col"
                    rowSpan={2}
                    className={`${TH} w-40 text-center align-middle`}
                  >
                    Last Sold
                  </th>
                </tr>
                <tr>
                  <th scope="col" className="bg-accent/15 w-28 px-2.5 py-2 text-center">
                    Units Sold
                  </th>
                  <th scope="col" className="bg-accent/15 w-32 px-2.5 py-2 text-center">
                    Revenue
                  </th>
                </tr>
              </>
            }
          >
            {outOfStock.rows.map((product) => {
              const picture = safeUrl(product.image_url)
              return (
                <tr key={product.id} className={ROW}>
                  <td className="py-2 pr-2.5 pl-4 align-middle">
                    <div className="flex min-w-0 items-center gap-3">
                      {picture ? (
                        <img
                          src={picture}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-11 w-11 shrink-0 object-contain"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="text-text-muted bg-surface border-border flex h-11 w-11 shrink-0 items-center justify-center rounded-md border"
                        >
                          <ImageIcon width={18} height={18} />
                        </span>
                      )}
                      <div className="min-w-0">
                        <ProductName product={product} />
                        {product.handle && (
                          <span
                            title={product.handle}
                            className="text-text-muted block truncate text-[0.72rem]"
                          >
                            {product.handle}
                          </span>
                        )}
                        {product.label && (
                          <span
                            className={`mt-0.5 inline-block rounded-md px-2 py-px text-[0.7rem] font-bold ${
                              product.level?.toLowerCase() === 'low'
                                ? 'bg-warning-bg text-warning'
                                : 'bg-accent-tint text-text'
                            }`}
                          >
                            {product.label}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-2.5 py-2 text-center align-middle">
                    <span className="bg-danger-bg text-danger inline-block min-w-10 rounded-full px-3 py-0.5 text-[0.82rem] font-bold tabular-nums">
                      {formatCount(product.total_inventory)}
                    </span>
                  </td>
                  <td className={`${TD} text-center`}>
                    {formatCount(product.units_sold)}
                  </td>
                  <td className={`${TD} text-center`}>{formatCount(product.orders)}</td>
                  <td className={`${TD} text-center`}>
                    {product.revenue == null
                      ? '—'
                      : formatPrice(product.revenue, currency)}
                  </td>
                  <td className={`${TD} bg-accent-tint/70 text-center`}>
                    <span className="inline-flex items-center justify-center gap-2 font-bold">
                      <BarChartIcon width={15} height={15} className="text-accent" />
                      {formatCount(product.recent_units_sold)}
                    </span>
                  </td>
                  <td className={`${TD} bg-accent-tint/70 text-center font-bold`}>
                    {product.recent_revenue == null
                      ? '—'
                      : formatPrice(product.recent_revenue, currency)}
                  </td>
                  <td className={`${TD} text-center whitespace-nowrap`}>
                    <span className="inline-flex items-center justify-center gap-2">
                      <CalendarIcon width={15} height={15} className="text-text-muted" />
                      {product.last_sold_on
                        ? formatDayShort(product.last_sold_on)
                        : 'Never'}
                    </span>
                  </td>
                </tr>
              )
            })}
          </ListPanel>
        )

      case 'unsold_products':
        return (
          <ListPanel
            title={titleOf(key)}
            total={totals[key]}
            list={unsold}
            empty="Every active product sold something in this period."
            note={
              mostStockFirst && unsold.rows.length > 1
                ? 'Most stock first: money sitting on the shelves.'
                : undefined
            }
            head={
              <tr>
                <th scope="col" className={`${TH_LEFT} pl-4`}>
                  Product
                </th>
                <th scope="col" className={`${TH} w-24`}>
                  Stock
                </th>
                <th scope="col" className={`${TH} w-32 pr-4`}>
                  Last sold
                </th>
              </tr>
            }
          >
            {unsold.rows.map((product) => (
              <tr key={product.id} className={ROW}>
                <td className="py-1.5 pr-2.5 pl-4 align-middle">
                  <ProductName product={product} />
                </td>
                <td className={`${TD} font-bold`}>
                  {formatCount(product.total_inventory)}
                </td>
                <td className={`${TD} text-text-muted pr-4 whitespace-nowrap`}>
                  {product.last_sold_on ? formatDayShort(product.last_sold_on) : 'Never'}
                </td>
              </tr>
            ))}
          </ListPanel>
        )

      case 'low_products':
        return (
          <ListPanel
            title={titleOf(key)}
            total={totals[key]}
            list={low}
            empty="No low sellers in this period."
            note={
              hasFree
                ? `Rows at ${formatPrice(0, currency)} sold units but brought in no revenue.`
                : undefined
            }
            head={
              <tr>
                <th scope="col" className={`${TH_LEFT} pl-4`}>
                  Product
                </th>
                <th scope="col" className={`${TH} w-16`}>
                  Units
                </th>
                <th scope="col" className={`${TH} w-28`}>
                  Revenue
                </th>
                <th scope="col" className={`${TH} w-24 pr-4`}>
                  Stock
                </th>
              </tr>
            }
          >
            {low.rows.map((product) => (
              <tr key={product.id} className={ROW}>
                <td className="py-1.5 pr-2.5 pl-4 align-middle">
                  <ProductName product={product} />
                </td>
                <td className={TD}>{formatCount(product.units_sold)}</td>
                <td
                  className={`${TD} font-bold ${product.revenue === 0 ? 'text-warning' : ''}`}
                >
                  {formatPrice(product.revenue, currency)}
                </td>
                <td className={`${TD} pr-4`}>{formatCount(product.total_inventory)}</td>
              </tr>
            ))}
          </ListPanel>
        )
    }
  }

  return (
    <section
      aria-label="Product lists"
      className={`${CARD} flex min-w-0 flex-col overflow-clip ${className}`}
    >
      <div
        role="tablist"
        aria-label="Product lists"
        onKeyDown={onTabKeys}
        className="border-border flex shrink-0 gap-1 overflow-x-auto overflow-y-hidden border-b px-2.5"
      >
        {keys.map((key) => {
          const selected = key === current
          return (
            <button
              key={key}
              id={tabId(key)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => setChosen(key)}
              className={`flex shrink-0 cursor-pointer items-center gap-2 border-0 border-b-[3px] bg-transparent px-3 pt-3 pb-2 text-[0.84rem] font-bold whitespace-nowrap transition-colors ${
                selected
                  ? 'border-accent text-text'
                  : 'text-text-muted hover:text-text border-transparent'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-[3px] ${TABS[key].dot}`}
              />
              {titleOf(key)}
              <span
                className={`rounded-full px-2 text-[0.72rem] tabular-nums ${
                  key === 'out_of_stock_products'
                    ? 'bg-danger-bg text-danger'
                    : 'text-text-muted font-semibold'
                }`}
              >
                {formatCount(totals[key])}
              </span>
            </button>
          )
        })}
      </div>
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabId(current)}
        className="flex min-h-0 flex-1 flex-col pt-2"
      >
        {panel(current)}
      </div>
    </section>
  )
}
