import type { ReactNode } from 'react'
import { SearchIcon, XIcon } from '../../../components/ui/icons.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import type { PriceKind } from '../../../lib/api/pricing.ts'
import type { PriceListFilters } from '../hooks/usePricing.ts'

const KINDS: { value: PriceKind; label: string }[] = [
  { value: 'list', label: 'Price lists' },
  { value: 'customer', label: 'Customer prices' },
]
const SHOW = [
  { value: '', label: 'All' },
  { value: 'true', label: 'On' },
  { value: 'false', label: 'Off' },
]

interface Props {
  filters: PriceListFilters
  hasFilters: boolean
  onChange: (changes: Partial<PriceListFilters>) => void
  onReset: () => void
  actions?: ReactNode
}

/** The search row: Price lists / Customer prices, the search box, Show On / Off, Clear All and the page's buttons. */
export function PriceListsToolbar({
  filters,
  hasFilters,
  onChange,
  onReset,
  actions,
}: Props) {
  const [search, setSearch] = useDebouncedField(filters.search, (value) =>
    onChange({ search: value }),
  )
  return (
    <section
      aria-label="Price list filters"
      className="border-border bg-bg flex flex-col gap-3 rounded-2xl border p-4 sm:p-5 lg:flex-row lg:items-center"
    >
      <div
        role="group"
        aria-label="Kind"
        className="border-border bg-surface flex h-10 shrink-0 rounded-lg border p-0.5"
      >
        {KINDS.map((kind) => (
          <button
            key={kind.value}
            type="button"
            aria-pressed={filters.kind === kind.value}
            onClick={() => onChange({ kind: kind.value, search: '', active: '' })}
            className={`cursor-pointer rounded-md border-0 px-3 text-[0.82rem] font-semibold transition-colors ${
              filters.kind === kind.value
                ? 'bg-accent text-white'
                : 'text-text-muted hover:text-text bg-transparent'
            }`}
          >
            {kind.label}
          </button>
        ))}
      </div>

      <div className="border-border bg-surface focus-within:border-accent focus-within:outline-accent-tint flex h-11 min-w-0 items-center gap-2.5 rounded-lg border px-3.5 transition-colors focus-within:outline-2 lg:flex-1">
        <SearchIcon className="text-text-muted shrink-0" />
        <input
          type="search"
          aria-label="Search price lists"
          placeholder="Search by code or name…"
          maxLength={100}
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
        <div className="w-44">
          <SelectField
            inline
            id="filter-price-active"
            label="Show"
            value={filters.active}
            options={SHOW}
            onChange={(active) =>
              onChange({ active: active as PriceListFilters['active'] })
            }
          />
        </div>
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
    </section>
  )
}
