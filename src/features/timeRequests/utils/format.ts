import type { BadgeTone } from '../../../components/ui/Badge.tsx'
import type { AttendanceRequest } from '../../../lib/api/attendanceRequests.ts'
import { formatDateTimeAmPm } from '../../../lib/format.ts'

/** The pill colour of a request's status. */
export function statusTone(status: string): BadgeTone {
  switch (status) {
    case 'approved':
      return 'success'
    case 'rejected':
      return 'danger'
    case 'pending':
      return 'warning'
    default:
      return 'neutral'
  }
}

/** The backend's own wording when it sends one, else the status in words ("Pending"). */
export function statusText(item: Pick<AttendanceRequest, 'status' | 'statusLabel'>) {
  if (item.statusLabel) return item.statusLabel
  const word = item.status.replace(/[_-]+/g, ' ').trim()
  return word ? word.charAt(0).toUpperCase() + word.slice(1) : '—'
}

/** "2026-11-04" → "04 Nov 2026" (the calendar day, never shifted by a time zone). */
export function dayText(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return value || '—'
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  )
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

/** "09:30" or "09:30:00" → "9:30 AM". Anything else is shown as it came. */
export function timeText(value: string): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(value)
  if (!match) return value || '—'
  const hours = Number(match[1])
  return `${hours % 12 || 12}:${match[2]} ${hours < 12 ? 'AM' : 'PM'}`
}

/** "9:00 AM – 5:30 PM". */
export function rangeText(
  item: Pick<AttendanceRequest, 'startTime' | 'endTime'>,
): string {
  return `${timeText(item.startTime)} – ${timeText(item.endTime)}`
}

/** A timestamp from the backend with AM / PM, or a dash. */
export function stampText(value: string): string {
  return value ? formatDateTimeAmPm(value) : '—'
}

/** Today as `YYYY-MM-DD` on this computer's calendar. */
export function todayText(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
