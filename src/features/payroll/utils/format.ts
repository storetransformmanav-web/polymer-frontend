import { formatCurrency, formatDateTimeAmPm } from '../../../lib/format.ts'
import type { PayrollPeriod } from '../../../lib/api/payroll.ts'

/** 420 → "7h 00m" (the same wording the backend uses for its own figures). */
export function minutesText(minutes: number): string {
  const total = Math.max(0, Math.round(minutes))
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m`
}

/** A punch time as 12-hour with AM / PM; a plain "HH:MM" is turned the same way, anything else is shown as sent. */
export function timeText(value: string | null): string {
  if (!value) return '—'
  if (value.includes('T')) return formatDateTimeAmPm(value).split(', ').pop() ?? value
  const match = /^(\d{1,2}):(\d{2})/.exec(value)
  if (!match) return value
  const hours = Number(match[1])
  return `${String(hours % 12 || 12).padStart(2, '0')}:${match[2]} ${hours < 12 ? 'AM' : 'PM'}`
}

/** What a day earned or had deducted: a number is money, text is shown as sent, anything else is a dash. */
export function moneyText(value: unknown, currency: string): string {
  if (typeof value === 'number') return formatCurrency(value, currency)
  if (typeof value === 'string' && value.trim() !== '') {
    const number = Number(value)
    return Number.isFinite(number) ? formatCurrency(number, currency) : value
  }
  return '—'
}

/** The day's leave: text as sent, or the name inside a small object; a dash for none. */
export function leaveText(value: unknown): string {
  if (typeof value === 'string' && value.trim() !== '') return value
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    for (const key of ['label', 'name', 'leave_type_name', 'leave_type', 'type']) {
      const found = record[key]
      if (typeof found === 'string' && found.trim() !== '') return found
    }
    return 'On leave'
  }
  return '—'
}

/** The query string that opens a period again: `?period=month&month=2026-12`. */
export function periodQuery(period: PayrollPeriod | undefined): string {
  if (!period?.date_from) return ''
  if (period.kind === 'month')
    return `?period=month&month=${period.date_from.slice(0, 7)}`
  if (period.kind === 'week') return `?period=week&week=${period.date_from}`
  return ''
}

/** The backend's note up to its first colon ("No salary saved: add the salary…" → "No salary saved"). */
export function shortNote(note: string | null | undefined): string {
  return (note ?? '').split(':')[0].trim()
}

/** Drops the summary lines above the table's heading row (the row whose first cell is `heading`). */
export function withoutSummaryRows(csv: string, heading = 'Date'): string {
  const lines = csv.split(/\r?\n/)
  const at = lines.findIndex((l) =>
    new RegExp(`^\\uFEFF?"?${heading}"?\\s*[,;\\t]`, 'i').test(l),
  )
  return at > 0 ? lines.slice(at).join('\r\n') : csv
}

/** "2026-12-01" → "01 Dec 2026" (the calendar day as sent, no time-zone shift). */
export function dayLabel(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  if (!m) return date || '—'
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString(
    'en-GB',
    { day: '2-digit', month: 'short', year: 'numeric' },
  )
}

/** The short name of a neighbouring period from the API's `previous` / `next` ("2026-11" → "Nov 2026", a week → "30 Nov"). */
export function anchorLabel(anchor: string | null): string {
  if (!anchor) return ''
  const month = /^(\d{4})-(\d{2})$/.exec(anchor)
  if (month)
    return new Date(Number(month[1]), Number(month[2]) - 1, 1).toLocaleDateString(
      'en-GB',
      { month: 'short', year: 'numeric' },
    )
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(anchor)
  return day
    ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])).toLocaleDateString(
        'en-GB',
        { day: 'numeric', month: 'short' },
      )
    : anchor
}

/** A backend word such as `week_off` read as text ("Week off"). */
export function plainWord(value: string | null | undefined): string {
  const text = (value ?? '').replace(/[_-]+/g, ' ').trim()
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '—'
}

/** An ISO date-time as "11 Dec 2026, 07:08 AM". */
export function stampText(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
}

/** Drops everything from the first blank line on (the summary block under an employee's days). */
export function withoutFooterRows(csv: string): string {
  const lines = csv.split(/\r?\n/)
  const at = lines.findIndex((l) => l.replace(/[,;\t"\s]/g, '') === '')
  return at > 0 ? lines.slice(0, at).join('\r\n') : csv
}
