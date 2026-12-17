import { toYmd } from '../../../components/ui/dateRange.ts'
import type { MonthCell, MonthDay, MonthRow } from '../../../lib/api/endpoints.ts'
import { storeToday } from '../../../lib/storeTime.ts'

/** How far back the month dropdown goes. */
export const MONTHS_BACK = 24

const pad = (value: number) => String(value).padStart(2, '0')

const parts = (month: string) => {
  const [year, number] = month.split('-').map(Number)
  return { year, number }
}

/** This month on the store's calendar, `YYYY-MM`. */
export const currentMonth = () => toYmd(storeToday()).slice(0, 7)

/** "2026-01" moved by -1 → "2025-12". */
export function shiftMonth(month: string, by: number): string {
  const { year, number } = parts(month)
  const date = new Date(Date.UTC(year, number - 1 + by, 1))
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`
}

/** "November 2026". */
export function monthLabel(month: string): string {
  const { year, number } = parts(month)
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, number - 1, 1)))
}

/** The dropdown's months, newest (the current one) first. */
export const monthOptions = () => {
  const latest = currentMonth()
  return Array.from({ length: MONTHS_BACK + 1 }, (_, index) => {
    const value = shiftMonth(latest, -index)
    return { value, label: monthLabel(value) }
  })
}

/** A month's first day to its last — or to today, while the month is still running. */
export function monthRange(month: string): { from: string; to: string } {
  const { year, number } = parts(month)
  const from = `${month}-01`
  const last = `${month}-${pad(new Date(Date.UTC(year, number, 0)).getUTCDate())}`
  const today = toYmd(storeToday())
  return { from, to: last > today && from <= today ? today : last }
}

/** How a day's cell is drawn. */
export type CellKind =
  | 'full'
  | 'short'
  | 'incomplete'
  | 'live'
  | 'on_break'
  | 'leave'
  | 'absent'
  | 'holiday'
  | 'week_off'
  | 'blank'

/** The backend's word for a day the member's role does not work (set in HRMS → Settings). */
export const WEEK_OFF = 'week_off'

/** A week off for this member: the backend says so, from their role's schedule. */
export const isWeekOff = (cell: MonthCell) =>
  cell.status === WEEK_OFF || cell.day_type === WEEK_OFF

/** What a week-off box says: the backend's label for it, else "Week off". */
export const weekOffLabel = (cell: MonthCell) =>
  (cell.status === WEEK_OFF && cell.status_label?.trim()) || 'Week off'

/**
 * The days drawn as columns: those up to today — and the whole month once the backend says
 * something about a coming day (a member's week off or holiday on it).
 */
export function visibleDays(days: MonthDay[], rows: MonthRow[]): MonthDay[] {
  const coming = new Set(days.filter((day) => day.is_future).map((day) => day.date))
  const known = rows.some((row) =>
    row.days.some((cell) => coming.has(cell.date) && (cell.day_type || cell.status)),
  )
  return known ? days : days.filter((day) => !day.is_future)
}

/**
 * The backend's `tone` decides the colour. A tone it adds later, or hours worked on a day off, falls
 * back to the hours themselves: at least the expected time is "full", less is "short".
 */
/** The member is on a break right now: the backend says so in the cell's status, state or tone. */
export const isOnBreak = (cell: MonthCell) =>
  [cell.status, cell.state, cell.tone].some(
    (word) => word === 'on_break' || word === 'break',
  )

const LEAVE_WORD = /(^|_)leave($|_)/i

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

/**
 * Why a day has nothing to show: the backend's `note`, when it labels the day "-". '' otherwise.
 */
export function emptyDayNote(cell: MonthCell): string {
  const dashed = [cell.label, cell.status_label].some((word) =>
    ['-', '–', '—'].includes(textOf(word)),
  )
  return dashed ? textOf(cell.note) : ''
}

/** The day's `leave` as an object, when the backend sends one. */
const leaveObject = (cell: MonthCell) =>
  typeof cell.leave === 'object' && cell.leave !== null
    ? (cell.leave as Record<string, unknown>)
    : null

/**
 * The member is on leave that day: the backend says so in the status, day type, tone, state or a
 * tag, or sends the leave itself (one still waiting, refused or cancelled doesn't count).
 */
export function isOnLeave(cell: MonthCell): boolean {
  const words = [cell.status, cell.day_type, cell.tone, cell.state, ...(cell.tags ?? [])]
  if (words.some((word) => LEAVE_WORD.test(word ?? ''))) return true
  const leave = leaveObject(cell)
  if (leave) return !/pending|reject|cancel/i.test(textOf(leave.status))
  return Boolean(textOf(cell.leave) || textOf(cell.leave_name) || textOf(cell.leave_type))
}

/** The kind of leave ("Annual leave"), or '' when the backend doesn't name it. */
export function leaveName(cell: MonthCell): string {
  const leave = leaveObject(cell)
  return (
    textOf(cell.leave_name) ||
    textOf(leave?.name) ||
    textOf(leave?.leave_name) ||
    textOf(leave?.leave_type) ||
    textOf(cell.leave_type) ||
    textOf(cell.leave) ||
    (LEAVE_WORD.test(cell.status ?? '') ? textOf(cell.status_label) : '')
  )
}

export function cellKind(cell: MonthCell): CellKind {
  const worked = cell.worked_minutes ?? 0
  if (isOnBreak(cell)) return 'on_break'
  // Hours worked on a half day of leave keep their own colour; the box still says "On leave".
  if (worked <= 0 && isOnLeave(cell)) return 'leave'
  switch (cell.tone) {
    case 'short':
    case 'incomplete':
    case 'live':
    case 'absent':
    case 'holiday':
      return cell.tone
  }
  // On leave with nothing expected: hours worked then are not "full hours", the day stays a leave day.
  if (isOnLeave(cell) && !((cell.expected_minutes ?? 0) > 0)) return 'leave'
  if (worked > 0) return worked >= (cell.expected_minutes ?? 0) ? 'full' : 'short'
  if (cell.status === 'holiday') return 'holiday'
  if (isWeekOff(cell)) return WEEK_OFF
  return 'blank'
}

export const CELL_STYLES: Record<Exclude<CellKind, 'blank'>, string> = {
  full: 'border-accent/40 bg-accent-tint text-accent',
  short: 'border-danger/30 bg-danger-bg/60 text-danger',
  incomplete: 'border-warning/40 bg-warning-bg text-warning',
  live: 'border-info/40 bg-info-bg text-info',
  on_break: 'border-warning/60 bg-warning-bg text-warning ring-2 ring-warning/40',
  absent: 'border-danger/40 border-dashed bg-transparent text-danger',
  leave: 'border-violet/40 bg-violet-bg text-violet',
  // Days off are filled, coloured boxes: a holiday in teal, a week off in grey.
  holiday: 'border-holiday/40 bg-holiday-bg text-holiday',
  week_off: 'border-day-off/40 bg-day-off-bg text-day-off',
}

/** The key to the colours, shown above the grid. */
export const CELL_LEGEND: { kind: Exclude<CellKind, 'blank'>; label: string }[] = [
  { kind: 'full', label: 'Full hours' },
  { kind: 'short', label: 'Short hours' },
  { kind: 'incomplete', label: 'Incomplete' },
  { kind: 'live', label: 'Working now' },
  { kind: 'on_break', label: 'On break' },
  { kind: 'absent', label: 'Absent' },
  { kind: 'leave', label: 'On leave' },
  { kind: 'holiday', label: 'Holiday' },
  { kind: 'week_off', label: 'Week off' },
]
