import type { HrSettings } from '../../../lib/api/endpoints.ts'
import { formatDateTimeAmPm } from '../../../lib/format.ts'

export const DASH = '—'

/** The year it is in the UK now (the API's own default). */
export const currentUkYear = () =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London',
      year: 'numeric',
    }).format(new Date()),
  )

const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

export interface WeekDay {
  key: string
  label: string
  working: boolean
}

/** The role's week, Monday first: every day the answer lists, working or off. */
export function weekDays(working: string[], off: string[]): WeekDay[] {
  const lower = (days: string[]) => days.map((day) => day.toLowerCase())
  const on = new Set(lower(working))
  const listed = new Set([...on, ...lower(off)])
  const position = (day: string) => {
    const index = WEEK.indexOf(day)
    return index === -1 ? WEEK.length : index
  }
  return [...listed]
    .sort((a, b) => position(a) - position(b))
    .map((key) => ({
      key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      working: on.has(key),
    }))
}

export const withUnit = (
  value: number | null | undefined,
  one: string,
  many = `${one}s`,
) => (typeof value === 'number' ? `${value} ${value === 1 ? one : many}` : DASH)

export const minutes = (value: number | null | undefined) =>
  typeof value === 'number' ? `${value} min` : DASH

/** "2026-01-01" → "1 Jan 2026": a calendar day, so no time zone may move it. */
export function holidayDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return date
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed)
}

/** "Updated 27 Nov 2026, 12:05 PM by Sam", from what the answer has; null with no usable time. */
export function updatedLine(at: string | null | undefined, by: unknown): string | null {
  if (!at || Number.isNaN(new Date(at).getTime())) return null
  const who = typeof by === 'string' && by.trim() ? ` by ${by.trim()}` : ''
  return `Updated ${formatDateTimeAmPm(at)}${who}`
}

/** Everyone across the roles; null when a role has no count (a total is never guessed). */
export function totalEmployees(roles: HrSettings['roles']): number | null {
  if (!roles) return null
  let total = 0
  for (const role of roles) {
    if (typeof role.employees !== 'number') return null
    total += role.employees
  }
  return total
}

/** The daily flow as the answer words it, with "->" drawn as an arrow. */
export const flowText = (flow: string | null | undefined) =>
  flow?.replace(/->/g, '\u2192') || DASH
