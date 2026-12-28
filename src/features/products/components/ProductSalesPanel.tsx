import { Fragment, useState, type ReactNode } from 'react'
import { CustomerDetailsView } from '../../customers/index.ts'
import { DateRangePicker } from '../../../components/ui/DateRangePicker.tsx'
import { DetailSkeleton } from '../../../components/ui/DetailSection.tsx'
import {
  CalendarIcon,
  ChevronDownIcon,
  OrdersIcon,
  BoxesIcon,
  PoundIcon,
  TagIcon,
  UsersIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { Highlight } from '../../../components/ui/Highlight.tsx'
import { KpiCards, type Kpi } from '../../../components/ui/KpiCards.tsx'
import { SalesChart } from '../../../components/ui/SalesChart.tsx'
import { SALES_RANGE_PRESETS } from '../../../components/ui/salesRangePresets.ts'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { PRODUCT_SALES_GROUPS, type ProductSales } from '../../../lib/api/productSales.ts'
import { formatPrice } from '../../../lib/format.ts'
import { formatCount, formatDayShort, formatPeriod } from '../../../lib/salesFormat.ts'
import { useProductSales } from '../hooks/useProductSales.ts'
import { matchesSearch } from '../utils/tableSearch.ts'
import { ProductSalesOrders } from './ProductSalesOrders.tsx'
import { TableSearch } from './TableSearch.tsx'
import { VariantOrdersRow } from './VariantOrdersRow.tsx'

const GROUP_LABELS = {
  auto: 'Automatic',
  day: 'By day',
  week: 'By week',
  month: 'By month',
}
const CARD = 'border-border bg-bg min-w-0 rounded-[14px] border shadow-xs'
const TH =
  'bg-table-head border-border-strong text-text border-b px-3 py-2.5 text-[0.7rem] font-bold tracking-wide uppercase'
const TD = 'border-border border-b px-3 py-2.5 text-[0.82rem]'
const NUMBER = `${TD} text-right tabular-nums`
const BUTTON =
  'border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors'

/** "▲ 12.5%" beside a figure, coloured by direction; nothing when there is nothing to compare. */
function Change({ percent }: { percent: number | null }) {
  if (percent === null) return null
  return (
    <span className={`font-semibold ${percent < 0 ? 'text-danger' : 'text-accent'}`}>
      {percent < 0 ? '▼' : '▲'} {Math.abs(percent).toLocaleString('en-GB')}%
    </span>
  )
}

function TableCard({
  title,
  count,
  shown,
  empty,
  search,
  head,
  children,
}: {
  title: string
  count: number
  /** How many rows match the search: the same as `count` without one. */
  shown: number
  empty: string
  search: ReactNode
  head: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-label={title} className={`${CARD} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <h2 className="text-text m-0 flex items-center gap-2 text-[0.95rem] font-bold">
          {title}
          <span className="bg-accent-tint text-accent rounded-full px-2 py-0.5 text-[0.72rem]">
            {shown === count ? count : `${shown} of ${count}`}
          </span>
        </h2>
        {count > 0 && search}
      </div>
      {shown === 0 ? (
        <p className="border-border text-text-muted m-0 border-t px-4 py-10 text-center text-[0.85rem]">
          {count === 0 ? empty : 'Nothing matches your search.'}
        </p>
      ) : (
        <div className="max-h-[22rem] overflow-auto">
          <table className="w-full min-w-[26rem] border-separate border-spacing-0">
            <thead className="sticky top-0">
              <tr>{head}</tr>
            </thead>
            <tbody>{children}</tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function Figures({ sales }: { sales: ProductSales }) {
  const money = (value: number | null) =>
    value === null ? '—' : formatPrice(value, sales.currency || 'GBP')
  const margin = sales.margin_percent
  const items: Kpi[] = [
    {
      label: 'Units sold',
      value: formatCount(sales.units_sold),
      note: <Change percent={sales.units_change_percent} />,
      icon: BoxesIcon,
    },
    {
      label: 'Revenue',
      value: money(sales.revenue),
      note: <Change percent={sales.revenue_change_percent} />,
      icon: PoundIcon,
    },
    { label: 'Orders', value: formatCount(sales.orders), icon: OrdersIcon },
    { label: 'Customers', value: formatCount(sales.customers), icon: UsersIcon },
    { label: 'Average price', value: money(sales.average_price), icon: TagIcon },
    {
      label: 'Last sold',
      value: sales.last_sold_on ? formatDayShort(sales.last_sold_on) : '—',
      icon: CalendarIcon,
    },
  ]
  // Profit only for people who may see costs, and only when the answer carries it.
  if (!sales.costs_hidden && sales.profit !== null) {
    items.push({
      label: 'Profit',
      value: money(sales.profit),
      note: margin === null ? undefined : `${margin.toLocaleString('en-GB')}% margin`,
      icon: PoundIcon,
      tone: sales.profit < 0 ? 'danger' : 'good',
    })
  }
  return <KpiCards items={items} compact />
}

function Tables({
  sales,
  shop,
  onOpenCustomer,
}: {
  sales: ProductSales
  shop?: string
  onOpenCustomer: (id: string, name: string) => void
}) {
  // The variant whose orders are open under its row (one at a time).
  const [openVariant, setOpenVariant] = useState('')
  const money = (value: number | null) =>
    value === null ? '—' : formatPrice(value, sales.currency || 'GBP')
  const profit = !sales.costs_hidden && sales.variants.some((row) => row.profit !== null)
  // Both lists come whole in the answer, so searching them asks for nothing.
  const [variantSearch, setVariantSearch] = useState('')
  const [customerSearch, setCustomerSearch] = useState('')
  const variants = sales.variants.filter((row) =>
    matchesSearch(variantSearch.trim(), row.title, row.sku),
  )
  const customers = sales.top_customers.filter((row) =>
    matchesSearch(customerSearch.trim(), row.name, row.email),
  )
  const th = (label: string, right = false) => (
    <th scope="col" className={`${TH} ${right ? 'text-right' : 'text-left'}`}>
      {label}
    </th>
  )
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <TableCard
        title="Sales by variant"
        count={sales.variants.length}
        shown={variants.length}
        empty="No variant sold in this period."
        search={
          <TableSearch
            label="Search variants"
            value={variantSearch}
            onChange={setVariantSearch}
          />
        }
        head={
          <>
            {th('Variant')}
            {th('Units', true)}
            {th('Orders', true)}
            {th('Revenue', true)}
            {profit && th('Profit', true)}
          </>
        }
      >
        {variants.map((row, index) => {
          const open = Boolean(row.id) && openVariant === row.id
          const canOpen = Boolean(row.id) && (row.orders ?? 0) > 0
          return (
            <Fragment key={row.id || index}>
              <tr className="hover:bg-accent-tint/60">
                <td className={TD}>
                  <span className="text-text block font-semibold">
                    <Highlight text={row.title || '—'} query={variantSearch} />
                  </span>
                  {row.sku && (
                    <span className="text-text-muted block text-[0.72rem]">
                      SKU <Highlight text={row.sku} query={variantSearch} />
                    </span>
                  )}
                </td>
                <td className={NUMBER}>{formatCount(row.units)}</td>
                <td className={NUMBER}>
                  {canOpen ? (
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-label={`${open ? 'Hide' : 'Show'} orders of ${row.title || row.sku || 'this variant'}`}
                      onClick={() => setOpenVariant(open ? '' : row.id)}
                      className="text-text hover:text-accent inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 font-[inherit] text-[inherit] tabular-nums hover:underline"
                    >
                      {formatCount(row.orders)}
                      <ChevronDownIcon
                        width={12}
                        height={12}
                        className={`transition-transform ${open ? 'rotate-180' : ''}`}
                      />
                    </button>
                  ) : (
                    formatCount(row.orders)
                  )}
                </td>
                <td className={NUMBER}>{money(row.revenue)}</td>
                {profit && (
                  <td className={NUMBER}>
                    {money(row.profit)}
                    {row.margin !== null && (
                      <span className="text-text-muted block text-[0.7rem]">
                        {row.margin.toLocaleString('en-GB')}%
                      </span>
                    )}
                  </td>
                )}
              </tr>
              {open && (
                <VariantOrdersRow
                  productId={sales.product_id}
                  variantId={row.id}
                  shop={shop}
                  period={sales.period}
                  colSpan={profit ? 5 : 4}
                />
              )}
            </Fragment>
          )
        })}
      </TableCard>
      <TableCard
        title="Top customers"
        count={sales.top_customers.length}
        shown={customers.length}
        empty="No customer bought this product in this period."
        search={
          <TableSearch
            label="Search customers"
            value={customerSearch}
            onChange={setCustomerSearch}
          />
        }
        head={
          <>
            {th('Customer')}
            {th('Orders', true)}
            {th('Units', true)}
            {th('Revenue', true)}
          </>
        }
      >
        {customers.map((row, index) => (
          <tr key={row.id || index} className="hover:bg-accent-tint/60">
            <td className={TD}>
              {row.id ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenCustomer(row.id, row.name || row.email || 'Customer')
                  }
                  className="text-text hover:text-accent block cursor-pointer border-0 bg-transparent p-0 text-left font-[inherit] font-semibold hover:underline"
                >
                  <Highlight
                    text={row.name || row.email || 'Customer'}
                    query={customerSearch}
                  />
                </button>
              ) : (
                <span className="text-text block font-semibold">
                  <Highlight
                    text={row.name || row.email || 'Guest'}
                    query={customerSearch}
                  />
                </span>
              )}
              {row.name && row.email && (
                <span className="text-text-muted block text-[0.72rem]">
                  <Highlight text={row.email} query={customerSearch} />
                </span>
              )}
            </td>
            <td className={NUMBER}>{formatCount(row.orders)}</td>
            <td className={NUMBER}>{formatCount(row.units)}</td>
            <td className={NUMBER}>{money(row.revenue)}</td>
          </tr>
        ))}
      </TableCard>
    </div>
  )
}

/**
 * A product's **Sales History** tab (`GET /products/{id}/sales`): the period and chart grouping,
 * the figures, the trend, sales per variant and the top customers. Every figure is the backend's.
 */
export function ProductSalesPanel({
  productId,
  shop,
  onOpenCustomer,
}: {
  productId: string
  shop?: string
  /** Opens a top customer as a tab of the page; without it they open inside this tab. */
  onOpenCustomer?: (customer: { id: string; name: string }) => void
}) {
  const report = useProductSales(productId, shop)
  const { filters, sales } = report
  const period = sales?.period
  // A top customer opened in place of the report (this panel stays mounted, so the period,
  // search boxes and open rows are as they were when "Back" returns).
  const [customerId, setCustomerId] = useState('')

  if (customerId) {
    return (
      <CustomerDetailsView
        key={customerId}
        id={customerId}
        backLabel="Back to sales history"
        onBack={() => setCustomerId('')}
      />
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <section
        aria-label="Sales filters"
        className={`${CARD} flex flex-wrap items-center gap-3 p-3 text-[0.82rem] sm:px-4`}
      >
        <span className="text-text font-semibold">Period</span>
        <DateRangePicker
          label="Sales period"
          from={filters.from}
          to={filters.to}
          presets={SALES_RANGE_PRESETS}
          onChange={report.setFilters}
        />
        <SelectField
          id="product-sales-group"
          label="Group by"
          inline
          value={filters.groupBy}
          options={PRODUCT_SALES_GROUPS.map((value) => ({
            value,
            label: GROUP_LABELS[value],
          }))}
          onChange={(value) =>
            report.setFilters({ groupBy: value as typeof filters.groupBy })
          }
        />
        <button
          type="button"
          onClick={report.resetFilters}
          disabled={!report.hasFilters}
          className="border-border text-text-muted hover:border-danger hover:text-danger flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border bg-transparent px-3 font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50"
        >
          <XIcon width={14} height={14} />
          Clear All
        </button>
        {period && (
          <p className="text-text-muted m-0 lg:ml-auto">
            <strong className="text-text font-semibold">
              {formatPeriod(period.date_from, period.date_to)}
            </strong>
            {period.previous_from && period.previous_to && (
              <>
                {' '}
                · compared with {formatPeriod(period.previous_from, period.previous_to)}
              </>
            )}
          </p>
        )}
      </section>

      {report.error ? (
        <div
          role="alert"
          className={`${CARD} flex flex-col items-center gap-3 px-4 py-12`}
        >
          <p className="text-text m-0 text-center text-[0.9rem]">{report.error}</p>
          <button type="button" className={BUTTON} onClick={report.retry}>
            Try again
          </button>
        </div>
      ) : !sales ? (
        <div role="status" aria-label="Loading sales">
          <DetailSkeleton />
        </div>
      ) : (
        <div
          aria-busy={report.isFetching}
          className={`flex min-w-0 flex-col gap-4 transition-opacity ${
            report.isShowingPrevious ? 'opacity-60' : ''
          }`}
        >
          {(sales.label || sales.rank !== null) && (
            <p className="m-0 flex flex-wrap items-center gap-2 text-[0.82rem]">
              {sales.label && (
                <span
                  className={`rounded-full px-3 py-1 font-semibold ${
                    sales.level === 'none'
                      ? 'bg-bg text-text-muted border-border border'
                      : 'bg-accent-tint text-accent'
                  }`}
                >
                  {sales.label}
                </span>
              )}
              {sales.rank !== null && (
                <span className="text-text-muted">
                  Rank #{formatCount(sales.rank)}
                  {sales.ranked_products !== null &&
                    ` of ${formatCount(sales.ranked_products)} products`}{' '}
                  in its store
                </span>
              )}
            </p>
          )}
          <Figures sales={sales} />
          <div className="flex h-80 min-w-0 flex-col [&>section]:flex-1">
            <SalesChart overview={sales} />
          </div>
          <Tables
            sales={sales}
            shop={shop}
            onOpenCustomer={(id, name) =>
              onOpenCustomer ? onOpenCustomer({ id, name }) : setCustomerId(id)
            }
          />
          <ProductSalesOrders sales={sales} shop={shop} />
        </div>
      )}
    </div>
  )
}
