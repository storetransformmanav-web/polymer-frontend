import { formatDateTimeAmPm } from '../../../lib/format.ts'

export const figure = (value: number | null) =>
  value === null ? '—' : value.toLocaleString('en-GB')

/** A day (`2027-01-12`) written the UK way; a date-time keeps its time. */
export function dayText(value: string): string {
  if (value === '') return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(`${value}T00:00:00Z`))
  }
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : formatDateTimeAmPm(value)
}

/**
 * Fields the product page already shows elsewhere (Overview specifications and description, the chosen
 * variant's own Details card), so the Stock & details card leaves them out instead of repeating them.
 */
export const SHOWN_ELSEWHERE = new Set([
  'description',
  'category',
  'weight_kg',
  'barcode',
  'retail_price',
])
