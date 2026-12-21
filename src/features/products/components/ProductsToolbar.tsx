import { useState, type ReactNode } from 'react'
import {
  isBackwardsRange,
  type ProductFilters,
  type ProductsFacets,
} from '../../../app/store/productsSlice.ts'
import { DateRangePicker } from '../../../components/ui/DateRangePicker.tsx'
import {
  ArrowUpDownIcon,
  BoxesIcon,
  CalendarIcon,
  ChevronDownIcon,
  ListChecksIcon,
  SearchIcon,
  SlidersIcon,
  TagIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { withAll } from '../../../components/ui/selectOptions.ts'
import { SelectField, type SelectOption } from '../../../components/ui/SelectField.tsx'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import { useShops } from '../../../hooks/useShops.ts'
import { shopValue } from '../../../app/store/shopSlice.ts'
import { useProductStatusCounts } from '../hooks/useProductStatusCounts.ts'
import { useStoreTags } from '../hooks/useStoreTags.ts'
import { STOCK_OPTIONS } from '../utils/filterOptions.ts'
import { mergeTags } from '../utils/tagSuggestions.ts'
import type {
  ProductDateField,
  ProductListResponse,
  ProductSort,
  ProductStatus,
  SellingLevel,
} from '../../../lib/api/endpoints.ts'

const STATUS_TABS: { value: ProductStatus | ''; label: string }[] = [
  { value: '', label: 'All Products' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'ARCHIVED', label: 'Archived' },
]
const STATUS_VALUES = STATUS_TABS.map((tab) => tab.value)

const SORT_CHOICES: { value: ProductSort; label: string }[] = [
  { value: 'created_at', label: 'Date created' },
  { value: 'updated_at', label: 'Last updated' },
  { value: 'title', label: 'Name' },
  { value: 'price', label: 'Price' },
]
const SORT_OPTIONS: SelectOption[] = SORT_CHOICES
/** Not offered in the dropdown, but the Inventory column's header sorts by it: then it is named. */
const INVENTORY_SORT: SelectOption = { value: 'inventory', label: 'Inventory' }
/** Likewise the Orders column's header sorts by these: named only while one is on. */
const ORDER_SORTS: Partial<Record<ProductSort, string>> = {
  total_orders: 'Orders',
  total_units_sold: 'Units sold',
}

type SellingSummary = NonNullable<ProductListResponse['selling_summary']>

/**
 * The Selling level choices, each with its count from `selling_summary` and the backend's band
 * edges (`best_from`, `medium_from`) when it sends them.
 */
function sellingOptions(summary: SellingSummary | null): SelectOption[] {
  const best = summary?.best_from
  const medium = summary?.medium_from
  const range: Record<SellingLevel, string> = {
    best: typeof best === 'number' ? `${best}+ orders` : '',
    medium:
      typeof medium === 'number' && typeof best === 'number'
        ? `${medium}–${best - 1} orders`
        : '',
    low: typeof medium === 'number' ? `0–${medium - 1} orders` : '',
  }
  const words: Record<SellingLevel, string> = {
    best: 'Best selling',
    medium: 'Medium selling',
    low: 'Low selling',
  }
  const levels: SellingLevel[] = ['best', 'medium', 'low']
  return [
    { value: '', label: 'All selling levels' },
    ...levels.map((level) => {
      const count = summary?.[level]
      const extra = [
        range[level],
        typeof count === 'number' ? count.toLocaleString('en-GB') : '',
      ].filter(Boolean)
      return {
        value: level,
        label: extra.length ? `${words[level]} (${extra.join(' · ')})` : words[level],
      }
    }),
  ]
}
const DATE_FIELD_OPTIONS: { value: ProductDateField; label: string }[] = [
  { value: 'created', label: 'Created' },
  { value: 'updated', label: 'Updated' },
]
const ORDER_OPTIONS: SelectOption[] = [
  { value: 'desc', label: 'Descending' },
  { value: 'asc', label: 'Ascending' },
]

// The filter grid is compact, like the Orders and Customers pages: shorter controls, smaller text.
const FIELD_LABEL = 'text-text flex items-center gap-1.5 text-[0.72rem] font-semibold'

interface ProductsToolbarProps {
  filters: ProductFilters
  facets: ProductsFacets
  total: number | null
  /** The list answer's `selling_summary` (counts per selling level), when the user may see orders. */
  sellingSummary?: SellingSummary | null
  /** Show the Selling level filter (off for a user with no access to orders). */
  showSellingLevel?: boolean
  hasFilters: boolean
  /** Rows are ticked: Clear All also has something to clear. */
  hasSelection?: boolean
  /** Buttons placed between Filters and Clear All (Add product, the Edit icon). */
  actions?: ReactNode
  onChange: (changes: Partial<ProductFilters>) => void
  /** Clear All: the page clears its filters and any ticked rows. */
  onReset: () => void
}

/**
 * Search, the Filters button, the page's actions (Add product, Edit) and Clear All in
 * one row, and the collapsible filter grid
 * under it (its first field is the status, with a count on every choice). Typing in
 * the search/price boxes is instant locally and sent to the API once the
 * user pauses (see useDebouncedField); selects apply immediately.
 */
export function ProductsToolbar({
  filters,
  facets,
  total,
  sellingSummary = null,
  showSellingLevel = false,
  hasFilters,
  hasSelection = false,
  actions,
  onChange,
  onReset,
}: ProductsToolbarProps) {
  // Collapsed by default on every screen size; the Filters button reveals the grid.
  const [filtersOpen, setFiltersOpen] = useState(false)
  // The counts are only shown in the dropdown, so they are requested once the grid is open.
  const counts = useProductStatusCounts(filters, STATUS_VALUES, filtersOpen)
  // The Tag dropdown lists every tag that is on a product, from the tags API — for the chosen
  // store, or every store with "All shops" — merged with the tags seen so far. Asked for only
  // once the grid is open.
  const { shops } = useShops()
  const tagShops = filters.shop ? [filters.shop] : shops.map(shopValue)
  const { tags: storeTags } = useStoreTags(tagShops, {
    enabled: filtersOpen,
    onProducts: true,
  })
  const tagChoices = mergeTags(storeTags, facets.tags)
  // The status choices, each with its count ("Active (980)"). The open one can fall back
  // to the list's own total while its count loads.
  const statusOptions: SelectOption[] = STATUS_TABS.map((tab) => {
    const count = counts[tab.value] ?? (filters.status === tab.value ? total : null)
    return {
      value: tab.value,
      label:
        count === null ? tab.label : `${tab.label} (${count.toLocaleString('en-GB')})`,
    }
  })
  const [search, setSearch] = useDebouncedField(filters.search, (search) =>
    onChange({ search }),
  )
  const dateName = filters.dateField === 'updated' ? 'Updated date' : 'Created date'

  return (
    <section
      aria-label="Product filters"
      className="border-border bg-bg flex flex-col gap-4 rounded-2xl border p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="border-border bg-surface focus-within:border-accent focus-within:outline-accent-tint flex h-11 min-w-0 items-center gap-2.5 rounded-lg border px-3.5 transition-colors focus-within:outline-2 lg:flex-1">
          <SearchIcon className="text-text-muted shrink-0" />
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search by SKU and title"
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
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="product-filter-grid"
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
            disabled={!hasFilters && !hasSelection}
            className={`flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 ${
              hasFilters || hasSelection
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
        id="product-filter-grid"
        inert={!filtersOpen}
        className={`grid transition-all duration-300 ease-out motion-reduce:transition-none ${
          filtersOpen ? 'grid-rows-[1fr] opacity-100' : '-mt-4 grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="-m-1 overflow-hidden p-1">
          <div className="grid grid-cols-2 gap-3 min-[560px]:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            <SelectField
              compact
              id="filter-status-grid"
              label="Product status"
              icon={ListChecksIcon}
              value={filters.status}
              options={statusOptions}
              onChange={(status) => onChange({ status: status as ProductStatus | '' })}
            />
            <SelectField
              compact
              id="filter-tag"
              label="Tag"
              icon={TagIcon}
              value={filters.tag}
              options={withAll('All Tags', tagChoices, filters.tag)}
              onChange={(tag) => onChange({ tag })}
            />
            <SelectField
              compact
              id="filter-stock"
              label="Stock"
              icon={BoxesIcon}
              value={filters.stock}
              options={STOCK_OPTIONS}
              onChange={(stock) => onChange({ stock: stock as ProductFilters['stock'] })}
            />
            {showSellingLevel && (
              <SelectField
                compact
                id="filter-selling-level"
                label="Selling level"
                icon={ListChecksIcon}
                value={filters.sellingLevel}
                options={sellingOptions(sellingSummary)}
                onChange={(sellingLevel) =>
                  onChange({ sellingLevel: sellingLevel as SellingLevel | '' })
                }
              />
            )}
            <>
              <SelectField
                compact
                id="filter-sort"
                label="Sort by"
                icon={ArrowUpDownIcon}
                value={filters.sort}
                options={
                  filters.sort === 'inventory'
                    ? [...SORT_OPTIONS, INVENTORY_SORT]
                    : ORDER_SORTS[filters.sort]
                      ? [
                          ...SORT_OPTIONS,
                          { value: filters.sort, label: ORDER_SORTS[filters.sort] ?? '' },
                        ]
                      : SORT_OPTIONS
                }
                onChange={(sort) => onChange({ sort: sort as ProductSort })}
              />
              <SelectField
                compact
                id="filter-order"
                label="Order"
                value={filters.order}
                options={ORDER_OPTIONS}
                onChange={(order) =>
                  onChange({ order: order as ProductFilters['order'] })
                }
              />
            </>
            <SelectField
              compact
              id="filter-date-field"
              label="Date field"
              icon={CalendarIcon}
              value={filters.dateField}
              options={DATE_FIELD_OPTIONS}
              onChange={(dateField) =>
                onChange({ dateField: dateField as ProductDateField })
              }
            />
            <div className="col-span-2 flex min-w-0 flex-col gap-1">
              <span className={FIELD_LABEL}>
                <CalendarIcon width={14} height={14} className="text-text-muted" />
                {dateName}: start and end
              </span>
              <DateRangePicker
                compact
                label={`${dateName} range`}
                from={filters.dateFrom}
                to={filters.dateTo}
                onChange={({ from, to }) => onChange({ dateFrom: from, dateTo: to })}
              />
              {isBackwardsRange(filters) && (
                <p role="alert" className="text-danger m-0 text-[0.72rem]">
                  The start date is after the end date, so the dates are not applied.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
