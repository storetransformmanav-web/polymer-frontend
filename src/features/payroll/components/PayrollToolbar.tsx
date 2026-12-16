import { useState, type ReactNode } from 'react'
import {
  ChevronDownIcon,
  SearchIcon,
  SlidersIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import {
  PAYROLL_CONFIRMATIONS,
  PAYROLL_PAYMENTS,
  PAYROLL_ROLES,
  PAYROLL_SALARY_TYPES,
  type PayrollSort,
} from '../../../lib/api/payroll.ts'
import type { PayrollFilters } from '../hooks/usePayroll.ts'

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

const SORTS: { value: PayrollSort; label: string }[] = [
  { value: 'name', label: 'Name' },
  { value: 'employee_code', label: 'Employee code' },
  { value: 'total_pay', label: 'Total pay' },
  { value: 'worked', label: 'Hours worked' },
]

interface PayrollToolbarProps {
  filters: PayrollFilters
  hasFilters: boolean
  /** The period control, shown left of the Filters button. */
  beforeFilters?: ReactNode
  /** Shown right of the Filters button (Payroll Rules & Settings). */
  afterFilters?: ReactNode
  onChange: (changes: Partial<PayrollFilters>) => void
  onReset: () => void
  /** False for a view-only user (Finance): no Payment or Confirmation filter. */
  canManage: boolean
}

/** Search, Filters and Clear All in one row, with the collapsible compact grid under it (the Orders page's pattern). */
export function PayrollToolbar({
  filters,
  hasFilters,
  beforeFilters,
  afterFilters,
  onChange,
  onReset,
  canManage,
}: PayrollToolbarProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useDebouncedField(filters.search, (value) =>
    onChange({ search: value }),
  )

  return (
    <section
      aria-label="Payroll filters"
      className="border-border bg-bg flex flex-col gap-4 rounded-2xl border p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="border-border bg-surface focus-within:border-accent focus-within:outline-accent-tint flex h-11 min-w-0 items-center gap-2.5 rounded-lg border px-3.5 transition-colors focus-within:outline-2 lg:flex-1">
          <SearchIcon className="text-text-muted shrink-0" />
          <input
            type="search"
            aria-label="Search payroll"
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
          {beforeFilters}
          <button
            type="button"
            aria-expanded={open}
            aria-controls="payroll-filter-grid"
            onClick={() => setOpen(!open)}
            className="border-border bg-bg text-text hover:border-accent flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors"
          >
            <SlidersIcon width={16} height={16} />
            Filters
            <ChevronDownIcon
              width={14}
              height={14}
              className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            />
          </button>
          {afterFilters}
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
        id="payroll-filter-grid"
        inert={!open}
        className={`grid transition-all duration-300 ease-out motion-reduce:transition-none ${
          open ? 'grid-rows-[1fr] opacity-100' : '-mt-4 grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="-m-1 overflow-hidden p-1">
          <div className="grid grid-cols-2 items-end gap-3 min-[560px]:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            <SelectField
              compact
              id="payroll-filter-role"
              label="Role"
              value={filters.role}
              options={[
                { value: '', label: 'All roles' },
                ...PAYROLL_ROLES.map((role) => ({ value: role, label: cap(role) })),
              ]}
              onChange={(role) => onChange({ role })}
            />
            <SelectField
              compact
              id="payroll-filter-salary"
              label="Salary type"
              value={filters.salaryType}
              options={[
                { value: '', label: 'All salary types' },
                ...PAYROLL_SALARY_TYPES.map((type) => ({
                  value: type,
                  label: type === 'none' ? 'No salary saved' : cap(type),
                })),
              ]}
              onChange={(salaryType) => onChange({ salaryType })}
            />
            {canManage && (
              <SelectField
                compact
                id="payroll-filter-confirmation"
                label="Confirmation"
                value={filters.confirmation}
                options={[
                  { value: '', label: 'Any confirmation' },
                  ...PAYROLL_CONFIRMATIONS.map((status) => ({
                    value: status,
                    label: status === 'confirmed' ? 'Confirmed' : 'Not confirmed',
                  })),
                ]}
                onChange={(confirmation) => onChange({ confirmation })}
              />
            )}
            {canManage && (
              <SelectField
                compact
                id="payroll-filter-payment"
                label="Payment"
                value={filters.payment}
                options={[
                  { value: '', label: 'All payments' },
                  ...PAYROLL_PAYMENTS.map((payment) => ({
                    value: payment,
                    label: cap(payment),
                  })),
                ]}
                onChange={(payment) => onChange({ payment })}
              />
            )}
            <SelectField
              compact
              id="payroll-filter-sort"

              label="Sort by"
              value={filters.sort}
              options={SORTS}
              onChange={(sort) => onChange({ sort: sort as PayrollSort })}
            />
            <SelectField
              compact
              id="payroll-filter-order"
              label="Order"
              value={filters.order}
              options={[
                { value: 'asc', label: 'Ascending' },
                { value: 'desc', label: 'Descending' },
              ]}
              onChange={(order) => onChange({ order: order as 'asc' | 'desc' })}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
