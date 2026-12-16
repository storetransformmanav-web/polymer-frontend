import { useState, type ReactNode } from 'react'
import { DateRangePicker } from '../../../components/ui/DateRangePicker.tsx'
import {
  CalendarIcon,
  ChevronDownIcon,
  ListChecksIcon,
  PlusIcon,
  SearchIcon,
  SlidersIcon,
  TagIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { SelectField, type SelectOption } from '../../../components/ui/SelectField.tsx'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import type { LeaveCounts, LeaveType } from '../../../lib/api/leave.ts'
import type { LeaveRequestFilters, LeaveStatusTab } from '../hooks/useLeaveRequests.ts'

const STATUS_CHOICES: { value: LeaveStatusTab; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All requests' },
]

interface LeaveToolbarProps {
  filters: LeaveRequestFilters
  counts: LeaveCounts | null
  leaveTypes: LeaveType[]
  hasFilters: boolean
  onChange: (changes: Partial<LeaveRequestFilters>) => void
  onReset: () => void
  /** Opens the Assign leave window (HR / administrators); the button is left of Filters. */
  onAssign?: () => void
  /** The Export CSV button, left of Assign leave. */
  exportControl?: ReactNode
}

/**
 * Search, the Filters button and Clear All in one row, with the collapsible grid under it: the
 * **Status** (each choice with its count from the answer) and **Leave type**; the dates are in the row.
 * Typing is instant locally and sent after a pause (`useDebouncedField`); the dropdowns apply at once.
 */
export function LeaveToolbar({
  filters,
  counts,
  leaveTypes,
  hasFilters,
  onChange,
  onReset,
  onAssign,
  exportControl,
}: LeaveToolbarProps) {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [search, setSearch] = useDebouncedField(filters.search, (value) =>
    onChange({ search: value }),
  )

  const statusOptions: SelectOption[] = STATUS_CHOICES.map((choice) => {
    const count = counts?.[choice.value]
    return {
      value: choice.value,
      label:
        count == null
          ? choice.label
          : `${choice.label} (${count.toLocaleString('en-GB')})`,
    }
  })
  const typeOptions: SelectOption[] = [
    { value: '', label: 'All leave types' },
    ...leaveTypes.map((type) => ({ value: type.code, label: type.name })),
  ]

  return (
    <section
      aria-label="Leave filters"
      className="border-border bg-bg flex flex-col gap-4 rounded-2xl border p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="border-border bg-surface focus-within:border-accent focus-within:outline-accent-tint flex h-11 min-w-0 items-center gap-2.5 rounded-lg border px-3.5 transition-colors focus-within:outline-2 lg:flex-1">
          <SearchIcon className="text-text-muted shrink-0" />
          <input
            type="search"
            aria-label="Search leave requests"
            placeholder="Search by employee name or code…"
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
          {/* The dates sit in the search row, left of the Filters button (as on Orders). */}
          <span className="text-text flex items-center gap-1.5 text-[0.82rem] font-semibold whitespace-nowrap">
            <CalendarIcon width={16} height={16} className="text-text-muted" />
            Leave dates
          </span>
          <div className="min-w-0">
            <DateRangePicker
              label="Leave dates"
              from={filters.from}
              to={filters.to}
              onChange={({ from, to }) => onChange({ from, to })}
            />
          </div>
          {exportControl}
          {onAssign && (
            <button
              type="button"
              onClick={onAssign}
              className="bg-accent text-accent-contrast hover:bg-accent-hover inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border-none px-4 text-[0.82rem] font-semibold shadow-sm transition-colors"
            >
              <PlusIcon width={16} height={16} />
              Assign leave
            </button>
          )}
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="leave-filter-grid"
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
        </div>
      </div>

      <div
        id="leave-filter-grid"
        inert={!filtersOpen}
        className={`grid transition-all duration-300 ease-out motion-reduce:transition-none ${
          filtersOpen ? 'grid-rows-[1fr] opacity-100' : '-mt-4 grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="-m-1 overflow-hidden p-1">
          <div className="grid grid-cols-2 items-end gap-3 min-[560px]:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            <SelectField
              compact
              id="leave-filter-status"
              label="Status"
              icon={ListChecksIcon}
              value={filters.status}
              options={statusOptions}
              onChange={(status) => onChange({ status: status as LeaveStatusTab })}
            />
            <SelectField
              compact
              id="leave-filter-type"
              label="Leave type"
              icon={TagIcon}
              value={filters.leaveType}
              options={typeOptions}
              onChange={(leaveType) => onChange({ leaveType })}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
