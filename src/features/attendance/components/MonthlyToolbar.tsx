import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowUpDownIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  SearchIcon,
  SlidersIcon,
  UserCogIcon,
  UsersIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import {
  api,
  MONTHLY_ATTENDANCE_SORTS,
  type MonthlyAttendanceSort,
  type MonthRow,
} from '../../../lib/api/endpoints.ts'
import type { MonthlyFilters } from '../hooks/useMonthlyAttendance.ts'
import { humanize } from '../utils/format.ts'
import { currentMonth, monthOptions, shiftMonth } from '../utils/month.ts'
import { MemberFilter } from './MemberFilter.tsx'

const SORT_LABELS: Record<MonthlyAttendanceSort, string> = {
  name: 'Name',
  employee_code: 'Employee ID',
  total: 'Total hours',
}

const SQUARE_BUTTON =
  'border-border bg-bg text-text hover:border-accent inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors disabled:pointer-events-none disabled:opacity-40'
const FIELD_LABEL = 'text-text flex items-center gap-1.5 text-[0.72rem] font-semibold'

/** The previous / next arrows around the month dropdown. */
function MonthPicker({
  month,
  onChange,
}: {
  month: string
  onChange: (month: string) => void
}) {
  const options = monthOptions()
  const oldest = options[options.length - 1].value
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Previous month"
        disabled={month <= oldest}
        onClick={() => onChange(shiftMonth(month, -1))}
        className={SQUARE_BUTTON}
      >
        <ChevronRightIcon width={16} height={16} className="rotate-180" />
      </button>
      <div className="w-44">
        <SelectField
          id="attendance-month"
          label="Month"
          hideLabel
          value={month}
          options={options}
          onChange={onChange}
        />
      </div>
      <button
        type="button"
        aria-label="Next month"
        disabled={month >= currentMonth()}
        onClick={() => onChange(shiftMonth(month, 1))}
        className={SQUARE_BUTTON}
      >
        <ChevronRightIcon width={16} height={16} />
      </button>
    </div>
  )
}

/**
 * The role choices: `GET /roles`, asked once the filters are open, together with the roles of the
 * rows on screen (so the choice still works for someone who may not read the roles).
 */
function RoleSelect({
  value,
  rows,
  enabled,
  onChange,
}: {
  value: string
  rows: MonthRow[]
  /** The filters are open (the grid is always drawn, so it must not ask before that). */
  enabled: boolean
  onChange: (role: string) => void
}) {
  const roles = useQuery({
    queryKey: ['attendance', 'roles'],
    queryFn: () => api.roles.list(),
    staleTime: 5 * 60_000,
    enabled,
  })
  const choices = new Map<string, string>()
  for (const role of roles.data ?? []) choices.set(role.name, role.label)
  for (const { employee } of rows) {
    if (employee.role && !choices.has(employee.role)) {
      choices.set(employee.role, employee.role_label || humanize(employee.role))
    }
  }
  if (value && !choices.has(value)) choices.set(value, humanize(value))

  return (
    <SelectField
      id="attendance-role"
      label="Role"
      icon={UserCogIcon}
      compact
      value={value}
      options={[
        { value: '', label: 'All roles' },
        ...[...choices].map(([name, label]) => ({ value: name, label })),
      ]}
      onChange={onChange}
    />
  )
}

interface MonthlyToolbarProps {
  filters: MonthlyFilters
  /** The rows on screen. */
  rows: MonthRow[]
  /** May this person see other members? (the answer's `scope` isn't `own`). */
  isTeam: boolean
  hasFilters: boolean
  onChange: (changes: Partial<MonthlyFilters>) => void
  onReset: () => void
  /** Buttons at the end of the search row (Add user). */
  actions?: ReactNode
}

/**
 * The grid's toolbar, laid out like the Orders page's: one card whose top row has the search box,
 * the **Date** (the month), the Filters button and Clear All, over a collapsible grid with the
 * Member filter, the role and the sorting. Someone who sees only their own row has no search and
 * no filters, just the month.
 */
export function MonthlyToolbar({
  filters,
  rows,
  isTeam,
  hasFilters,
  onChange,
  onReset,
  actions,
}: MonthlyToolbarProps) {
  // Collapsed by default on every screen size; the Filters button reveals the grid.
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [search, setSearch] = useDebouncedField(filters.search, (value) =>
    onChange({ search: value }),
  )
  const clearable = hasFilters || search !== ''

  return (
    <section
      aria-label="Attendance filters"
      className="border-border bg-bg flex flex-col gap-4 rounded-2xl border p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        {isTeam ? (
          <div className="border-border bg-surface focus-within:border-accent focus-within:outline-accent-tint flex h-11 min-w-0 items-center gap-2.5 rounded-lg border px-3.5 transition-colors focus-within:outline-2 lg:flex-1">
            <SearchIcon className="text-text-muted shrink-0" />
            <input
              type="search"
              aria-label="Search by name or employee ID"
              placeholder="Search by name or employee ID…"
              maxLength={80}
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
        ) : (
          <p className="text-text-muted m-0 text-[0.85rem] lg:flex-1">
            Your own attendance for the chosen month.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-text flex items-center gap-1.5 text-[0.82rem] font-semibold whitespace-nowrap">
            <CalendarIcon width={16} height={16} className="text-text-muted" />
            Date
          </span>
          <MonthPicker month={filters.month} onChange={(month) => onChange({ month })} />
          {isTeam && (
            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-controls="attendance-filter-grid"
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
          )}
          <button
            type="button"
            onClick={() => {
              setSearch('')
              onReset()
            }}
            disabled={!clearable}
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

      {isTeam && (
        <div
          id="attendance-filter-grid"
          inert={!filtersOpen}
          className={`grid transition-all duration-300 ease-out motion-reduce:transition-none ${
            filtersOpen
              ? 'grid-rows-[1fr] opacity-100'
              : '-mt-4 grid-rows-[0fr] opacity-0'
          }`}
        >
          {/* Clipped only while closed: open, the Member list must reach past the card. */}
          <div className={`-m-1 p-1 ${filtersOpen ? '' : 'overflow-hidden'}`}>
            <div className="grid grid-cols-2 gap-3 min-[560px]:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              <div className="flex min-w-0 flex-col gap-1">
                <span className={FIELD_LABEL}>
                  <UsersIcon width={14} height={14} className="text-text-muted" />
                  Member
                </span>
                <MemberFilter
                  members={filters.members}
                  onChange={(members) => onChange({ members })}
                />
              </div>
              <RoleSelect
                value={filters.role}
                rows={rows}
                enabled={filtersOpen}
                onChange={(role) => onChange({ role })}
              />
              <SelectField
                id="attendance-sort"
                label="Sort by"
                icon={ArrowUpDownIcon}
                compact
                value={filters.sort}
                options={MONTHLY_ATTENDANCE_SORTS.map((value) => ({
                  value,
                  label: SORT_LABELS[value],
                }))}
                onChange={(sort) => onChange({ sort: sort as MonthlyAttendanceSort })}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
