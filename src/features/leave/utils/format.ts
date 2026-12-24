import type { BadgeTone } from '../../../components/ui/Badge.tsx'
import type { LeaveItem } from '../../../lib/api/leave.ts'

/** The status pill's colour: waiting = amber, approved = green, rejected = red, anything else grey. */
export function statusTone(status: string): BadgeTone {
  if (status === 'pending') return 'warning'
  if (status === 'approved') return 'success'
  if (status === 'rejected') return 'danger'
  return 'neutral'
}

/** The backend's own wording ("Waiting for approval"); its status word when it sends none. */
export function statusText(item: LeaveItem): string {
  if (item.statusLabel) return item.statusLabel
  return item.status ? item.status.charAt(0).toUpperCase() + item.status.slice(1) : '—'
}

export const leaveTypeName = (item: LeaveItem): string =>
  item.leaveName || item.leaveCode || 'Leave'

/** "Mon 21 – Wed 23 Dec 2026" from the backend; the two dates when it sends no label. */
export function datesText(item: LeaveItem): string {
  if (item.datesLabel) return item.datesLabel
  // `end_date` is the last day off, which is what the dates cover.
  const dates = [item.startDate, item.endDate].filter(Boolean)
  return dates.length === 2 && dates[0] !== dates[1]
    ? dates.join(' – ')
    : (dates[0] ?? '—')
}

/** "3", "0.5", or a dash. */
export const daysText = (days: number | null): string =>
  days === null ? '—' : String(days)

/** The date a request was made on, as a short readable date (a dash when unknown or unreadable). */
export function appliedText(value: string, format: (iso: string) => string): string {
  if (!value || Number.isNaN(new Date(value).getTime())) return '—'
  return format(value)
}

/** The year choices of the Leave page: two back, this year, next year. */
export function yearOptions(current = new Date().getFullYear()): string[] {
  return [current + 1, current, current - 1, current - 2].map(String)
}

/**
 * A `YYYY-MM-DD` day as "Fri 11 Dec 2026". It is the calendar day itself, so it is formatted as UTC
 * and never shifts with a time zone; anything that is not a day is shown as the backend sent it.
 */
export function dayText(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return value || '—'
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  )
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

/** The "To" date: the day back at work (`return_date`). A dash when the backend sends none. */
export const returnDayText = (item: LeaveItem): string =>
  item.returnDate ? dayText(item.returnDate) : '—'

/** `YYYY-MM-DD` plus one calendar day (UTC, so no time zone shifts it); '' when not a day. */
export function nextDay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return ''
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1),
  )
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

/**
 * The `return_date` to send: a half day returns on its own day, an empty "To" means one full day off
 * (the day after the start), otherwise the typed "To" date.
 */
export function returnDateToSend(start: string, to: string, half: boolean): string {
  if (half) return start
  return to || nextDay(start)
}

/** "Whole day", "Morning" or "Afternoon" from the backend's `half_day` (`am` / `pm`). */
export function partOfDayText(item: LeaveItem): string {
  const half = item.halfDay.trim().toLowerCase()
  if (half === 'am') return 'Morning'
  if (half === 'pm') return 'Afternoon'
  return 'Whole day'
}
