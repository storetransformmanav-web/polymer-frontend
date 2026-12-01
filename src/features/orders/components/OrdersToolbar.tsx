import { useState, type ReactNode } from 'react'
import type { OrderFilters, OrdersFacets } from '../../../app/store/ordersSlice.ts'
import { DateRangePicker } from '../../../components/ui/DateRangePicker.tsx'
import {
  ArrowUpDownIcon,
  CalendarIcon,
  ChevronDownIcon,
  DollarSignIcon,
  ListChecksIcon,
  SearchIcon,
  SlidersIcon,
  StoreIcon,
  TagIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { SearchableSelectField } from '../../../components/ui/SearchableSelectField.tsx'
import { withAll } from '../../../components/ui/selectOptions.ts'
import { SelectField, type SelectOption } from '../../../components/ui/SelectField.tsx'
import { shopValue } from '../../../app/store/shopSlice.ts'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import { useShops } from '../../../hooks/useShops.ts'
import {
  ORDER_FINANCIAL_STATUSES,
  ORDER_SORTS,
  type OrderFinancialStatusFilter,
  type OrderFulfillmentStatus,
  type OrderSort,
} from '../../../lib/api/endpoints.ts'
import { mergeTags, useStoreTags } from '../../products/index.ts'
import { useOrderChannels } from '../hooks/useOrderChannels.ts'
import { useOrderFulfillmentCounts } from '../hooks/useOrderFulfillmentCounts.ts'
import { humanize } from '../utils/format.ts'

const FULFILLMENT_TABS: { value: OrderFulfillmentStatus | ''; label: string }[] = [
  { value: '', label: 'All Orders' },
  { value: 'UNFULFILLED', label: 'Unfulfilled' },
  { value: 'PARTIALLY_FULFILLED', label: 'Partially fulfilled' },
  { value: 'FULFILLED', label: 'Fulfilled' },
  { value: 'ON_HOLD', label: 'On hold' },
]
const FULFILLMENT_VALUES = FULFILLMENT_TABS.map((tab) => tab.value)

const SORT_LABELS: Record<OrderSort, string> = {
  created_at: 'Date created',
  updated_at: 'Last updated',
  total: 'Total',
  name: 'Order number',
  customer: 'Customer',
}
const SORT_OPTIONS: SelectOption[] = ORDER_SORTS.map((value) => ({
  value,
  label: SORT_LABELS[value],
}))
const ORDER_OPTIONS: SelectOption[] = [
  { value: 'desc', label: 'Descending' },
  { value: 'asc', label: 'Ascending' },
]
const PAYMENT_OPTIONS: SelectOption[] = [
  { value: '', label: 'All Payments' },
  { value: 'REFUNDED,PARTIALLY_REFUNDED', label: 'Refunded or partially refunded' },
  // No standalone "Refunded" or "Voided" choice; the combined option matches the summary card.
  ...ORDER_FINANCIAL_STATUSES.filter(
    (value) => value !== 'REFUNDED' && value !== 'VOIDED',
  ).map((value) => ({
    value,
    label: humanize(value),
  })),
]

// The filter grid is compact: narrower columns, shorter controls, smaller text.
const FIELD_INPUT =
  'border-border bg-bg text-text focus:border-accent focus:outline-accent-tint h-8 w-full min-w-0 rounded-lg border px-2.5 text-[0.76rem] font-medium transition-colors outline-none focus:outline-2'
const FIELD_LABEL = 'text-text flex items-center gap-1.5 text-[0.72rem] font-semibold'

interface OrdersToolbarProps {
  /** Buttons at the end of the search row (Add order). */
  actions?: ReactNode
  filters: OrderFilters
  facets: OrdersFacets
  total: number | null
  hasFilters: boolean
  onChange: (changes: Partial<OrderFilters>) => void
  onReset: () => void
}

/**
 * One card, like the products and customers lists: the search row — search box, **Order Date**
 * range, the Filters button and Clear All — and the collapsible grid of selects under it, whose
 * first field is the fulfillment status with a count on every choice. Typing in the
 * search/total boxes is instant locally and sent to the API once the user pauses (see
 * useDebouncedField); selects and the date range apply immediately.
 */
export function OrdersToolbar({
  actions,
  filters,
  facets,
  total,
  hasFilters,
  onChange,
  onReset,
}: OrdersToolbarProps) {
  // Collapsed by default on every screen size; the Filters button reveals the grid.
  const [filtersOpen, setFiltersOpen] = useState(false)
  // The counts are only shown in the dropdown, so they are requested once the grid is open.
  const counts = useOrderFulfillmentCounts(filters, FULFILLMENT_VALUES, filtersOpen)
  // The fulfillment choices, each with its count ("Unfulfilled (82)"). The open one can fall
  // back to the list's own total while its count loads.
  const fulfillmentOptions: SelectOption[] = FULFILLMENT_TABS.map((tab) => {
    const count = counts[tab.value] ?? (filters.fulfillment === tab.value ? total : null)
    return {
      value: tab.value,
      label:
        count === null ? tab.label : `${tab.label} (${count.toLocaleString('en-GB')})`,
    }
  })

  // The channels come from the channels API, each with its number of orders; asked for once the
  // grid is open. A chosen channel the new dates or store don't list stays in the box.
  const { channels, failed: channelsFailed } = useOrderChannels(filters, filtersOpen)
  const channelOptions: SelectOption[] = [
    { value: '', label: 'All Channels' },
    ...channels.map((item) => {
      const name = item.channel || item.source
      return {
        value: item.source,
        label:
          typeof item.orders === 'number'
            ? `${name} (${item.orders.toLocaleString('en-GB')})`
            : name,
      }
    }),
  ]
  if (filters.source && !channels.some((item) => item.source === filters.source)) {
    channelOptions.push({ value: filters.source, label: filters.source })
  }

  // The Tag dropdown lists every tag the store has, from the tags API — for the chosen store, or
  // every store with "All shops" — merged with the tags seen on the orders loaded so far, and has
  // a search box. Asked for only once the grid is open.
  const { shops } = useShops()
  const tagShops = filters.shop ? [filters.shop] : shops.map(shopValue)
  const { tags: storeTags } = useStoreTags(tagShops, { enabled: filtersOpen })
  const tagChoices = mergeTags(storeTags, facets.tags, filters.tag ? [filters.tag] : [])

  const [search, setSearch] = useDebouncedField(filters.search, (search) =>
    onChange({ search }),
  )
  const [minTotal, setMinTotal] = useDebouncedField(filters.minTotal, (minTotal) =>
    onChange({ minTotal }),
  )
  const [maxTotal, setMaxTotal] = useDebouncedField(filters.maxTotal, (maxTotal) =>
    onChange({ maxTotal }),
  )

  return (
    <>
      <section
        aria-label="Order filters"
        className="border-border bg-bg flex flex-col gap-4 rounded-2xl border p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="border-border bg-surface focus-within:border-accent focus-within:outline-accent-tint flex h-11 min-w-0 items-center gap-2.5 rounded-lg border px-3.5 transition-colors focus-within:outline-2 lg:flex-1">
            <SearchIcon className="text-text-muted shrink-0" />
            <input
              type="search"
              aria-label="Search orders"
              placeholder="Smart Search: order number, customer, email, SKU, product…"
              maxLength={200}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="text-text placeholder:text-text-muted min-w-0 flex-1 border-none bg-transparent text-[0.9rem] outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch('')}
                className="text-text-muted hover:text-text cursor-pointer border-none bg-none p-0.5"
              >
                <XIcon width={16} height={16} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-text flex items-center gap-1.5 text-[0.82rem] font-semibold whitespace-nowrap">
              <CalendarIcon width={16} height={16} className="text-text-muted" />
              Order Date
            </span>
            <div className="min-w-0">
              <DateRangePicker
                label="Date range"
                from={filters.from}
                to={filters.to}
                onChange={(range) => onChange(range)}
              />
            </div>
            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-controls="order-filter-grid"
              onClick={() => setFiltersOpen(!filtersOpen)}
              className="border-border bg-bg text-text hover:border-accent flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors"
            >
              <SlidersIcon width={16} height={16} />
              Filters
              <ChevronDownIcon
                width={14}
                height={14}
                className={`transition-transform duration-200 ${filtersOpen ? 'rotate-180' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={onReset}
              disabled={!hasFilters}
              className={`flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 ${
                hasFilters
                  ? 'border-danger text-danger hover:bg-danger-bg'
                  : 'border-border text-text-muted hover:border-danger hover:text-danger'
              }`}
            >
              <XIcon width={14} height={14} />
              Clear All
            </button>
            {actions}
          </div>
        </div>

        <div
          id="order-filter-grid"
          inert={!filtersOpen}
          className={`grid transition-all duration-300 ease-out motion-reduce:transition-none ${
            filtersOpen
              ? 'grid-rows-[1fr] opacity-100'
              : '-mt-4 grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="-m-1 overflow-hidden p-1">
            {filtersOpen && channelsFailed && (
              <p role="alert" className="text-danger m-0 mb-2 text-[0.75rem]">
                Couldn&apos;t load the channels. The other filters still work.
              </p>
            )}
            <div className="grid grid-cols-2 gap-3 min-[560px]:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              <SelectField
                compact
                id="filter-fulfillment"
                label="Fulfillment status"
                icon={ListChecksIcon}
                value={filters.fulfillment}
                options={fulfillmentOptions}
                onChange={(fulfillment) =>
                  onChange({ fulfillment: fulfillment as OrderFulfillmentStatus | '' })
                }
              />
              <SelectField
                compact
                id="filter-channel"
                label="Channel"
                icon={StoreIcon}
                value={filters.source}
                options={channelOptions}
                onChange={(source) => onChange({ source })}
              />
              <SelectField
                compact
                id="filter-payment"
                label="Payment"
                icon={DollarSignIcon}
                value={filters.financial}
                options={PAYMENT_OPTIONS}
                onChange={(financial) =>
                  onChange({ financial: financial as OrderFinancialStatusFilter | '' })
                }
              />
              <SelectField
                compact
                id="filter-gateway"
                label="Payment gateway"
                icon={DollarSignIcon}
                value={filters.gateway}
                options={withAll('All gateways', facets.gateways, filters.gateway)}
                onChange={(gateway) => onChange({ gateway })}
              />
              <SearchableSelectField
                compact
                id="filter-tag"
                label="Tag"
                icon={TagIcon}
                value={filters.tag}
                values={tagChoices}
                allLabel="All Tags"
                onChange={(tag) => onChange({ tag })}
              />
              <div className="flex min-w-0 flex-col gap-1">
                <label htmlFor="filter-min-total" className={FIELD_LABEL}>
                  <DollarSignIcon width={14} height={14} className="text-text-muted" />
                  Min total
                </label>
                <input
                  id="filter-min-total"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  placeholder="0.00"
                  value={minTotal}
                  onChange={(event) => setMinTotal(event.target.value)}
                  className={FIELD_INPUT}
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <label htmlFor="filter-max-total" className={FIELD_LABEL}>
                  <DollarSignIcon width={14} height={14} className="text-text-muted" />
                  Max total
                </label>
                <input
                  id="filter-max-total"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  placeholder="Any"
                  value={maxTotal}
                  onChange={(event) => setMaxTotal(event.target.value)}
                  className={FIELD_INPUT}
                />
              </div>
              <SelectField
                compact
                id="filter-sort"
                label="Sort by"
                icon={ArrowUpDownIcon}
                value={filters.sort}
                options={SORT_OPTIONS}
                onChange={(sort) => onChange({ sort: sort as OrderSort })}
              />
              <SelectField
                compact
                id="filter-order"
                label="Order"
                value={filters.order}
                options={ORDER_OPTIONS}
                onChange={(order) => onChange({ order: order as OrderFilters['order'] })}
              />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
