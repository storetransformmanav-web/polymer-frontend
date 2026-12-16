import type { ReactNode } from 'react'
import { CalendarIcon, XIcon } from '../../../components/ui/icons.tsx'
import type { AttendanceFilters } from '../hooks/useAttendance.ts'
import { monthRange } from '../utils/month.ts'
import { MonthPicker } from './MonthPicker.tsx'

const FIELD_LABEL = 'text-text flex items-center gap-1.5 text-[0.82rem] font-semibold'

interface AttendanceToolbarProps {
  filters: AttendanceFilters
  /** The month the days were opened on, `YYYY-MM`. */
  month: string
  hasFilters: boolean
  rangeProblem: string | null
  onChange: (changes: Partial<AttendanceFilters>) => void
  onReset: () => void
  /** A control at the start of the row, before Date (the Manual requests button). */
  leading?: ReactNode
  /** Extra controls at the end of the row (the Columns menu). */
  actions?: ReactNode
}

/** One employee's toolbar: the month (as above the grid), Clear All and the Columns menu. */
export function AttendanceToolbar({
  filters,
  month,
  hasFilters,
  rangeProblem,
  onChange,
  onReset,
  leading,
  actions,
}: AttendanceToolbarProps) {
  return (
    <section
      aria-label="Attendance filters"
      className="border-border bg-bg flex flex-col gap-3 rounded-2xl border p-3 sm:px-4"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-end">
        <div className="flex flex-wrap items-center gap-3">
          {leading}
          <span className={`${FIELD_LABEL} whitespace-nowrap`}>
            <CalendarIcon width={16} height={16} className="text-text-muted" />
            Date
          </span>
          <MonthPicker
            id="employee-attendance-month"
            month={filters.from.slice(0, 7) || month}
            onChange={(next) => onChange(monthRange(next))}
          />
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

      {rangeProblem && (
        <p role="alert" className="text-danger text-[0.82rem] font-medium">
          {rangeProblem}
        </p>
      )}
    </section>
  )
}
