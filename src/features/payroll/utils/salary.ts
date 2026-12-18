import { formatCurrency } from '../../../lib/format.ts'

/** What a salary is "per", by its pay type: "£30,000.00 a year". */
export const SALARY_PER: Record<string, string> = {
  annual: 'a year',
  monthly: 'a month',
  hourly: 'an hour',
}

/** "£30,000.00 a year"; £0.00 when there is no figure. */
export function salaryText(
  value: number | null,
  payType: string,
  currency: string,
): string {
  return [formatCurrency(value ?? 0, currency), SALARY_PER[payType] ?? '']
    .filter(Boolean)
    .join(' ')
}

/** How many months after this one a salary change can be set to start. */
export const SALARY_MONTHS_AHEAD = 18

/**
 * The months a salary change can start from: this UK month and the next 18 (a year and a half),
 * as the 1st of each.
 * No past month — the backend refuses those (back pay is its own thing).
 */
export function salaryMonths(now = new Date()): { value: string; label: string }[] {
  const [year, month] = now
    .toLocaleDateString('en-CA', { timeZone: 'Europe/London' })
    .split('-')
    .map(Number)
  return Array.from({ length: SALARY_MONTHS_AHEAD + 1 }, (_, i) => {
    const date = new Date(Date.UTC(year, month - 1 + i, 1))
    return {
      value: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString('en-GB', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }),
    }
  })
}

/** "2027-01-01" → "January 2027" (the calendar month as sent, no time-zone shift). */
export function monthLabel(day: string): string {
  const date = new Date(`${day.slice(0, 7)}-01T00:00:00Z`)
  if (!/^\d{4}-\d{2}/.test(day) || Number.isNaN(date.getTime())) return day
  return date.toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/** How an increment is typed: a percentage of the salary, or an amount added to it. */
export type IncrementMode = 'percent' | 'amount'

/** The quick choices offered beside the percentage box. */
export const INCREMENT_PERCENTS = [2, 3, 5, 10] as const

/** The quick amounts offered in Amount mode, sized for the pay type (a year's, a month's, an hour's). */
export const INCREMENT_AMOUNTS: Record<string, readonly number[]> = {
  annual: [500, 1000, 2000, 5000],
  monthly: [50, 100, 250, 500],
  hourly: [0.25, 0.5, 1, 2],
}

/** The quick reasons offered under the reason box (any other can be typed). */
export const INCREMENT_REASONS = [
  'Annual review',
  'Promotion',
  'Performance',
  'Cost of living',
] as const

export const INCREMENT_PERCENT_MAX = 100
/** The largest salary the form will send (the same cap as the payslip amounts). */
export const SALARY_MAX = 100_000_000
/**
 * The largest hourly rate the form will send. A guard against a yearly figure typed into the
 * hourly box (30000 an hour), not a pay rule — the backend still has the last word.
 */
export const HOURLY_RATE_MAX = 1000

/** The most a salary of this pay type can be, as the form checks it. */
export function salaryMax(payType: string): number {
  return payType === 'hourly' ? HOURLY_RATE_MAX : SALARY_MAX
}

const cents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

/** A plain number typed ("2.5", "1000"); NaN for "1e3", "0x10", "-5" or anything else. */
function plainNumber(typed: string): number {
  const text = typed.trim()
  return /^(\d+(\.\d+)?|\.\d+)$/.test(text) ? Number(text) : Number.NaN
}

export interface IncrementResult {
  /** The salary after the increment, to the penny. */
  newSalary: number
  /** How much more it is. */
  difference: number
  /** How much more, as a percentage of the current salary (two decimals). */
  percent: number
}

/** What the typed increment makes of the current salary; null until a valid number is typed. */
export function applyIncrement(
  current: number,
  mode: IncrementMode,
  typed: string,
): IncrementResult | null {
  const value = plainNumber(typed)
  if (!Number.isFinite(value) || value <= 0) return null
  const newSalary = cents(
    mode === 'percent' ? current + (current * value) / 100 : current + value,
  )
  const difference = cents(newSalary - current)
  const percent = current > 0 ? cents((difference / current) * 100) : 0
  return { newSalary, difference, percent }
}

/** Why the typed increment can't be sent, or null when it can. */
export function incrementError(
  current: number,
  mode: IncrementMode,
  typed: string,
): string | null {
  const text = typed.trim()
  if (text === '') return 'Enter how much to raise the salary by.'
  const value = plainNumber(text)
  if (!Number.isFinite(value) || value <= 0) return 'Enter a number above 0.'
  if (mode === 'amount' && /\.\d{3,}$/.test(text))
    return 'Use at most two decimal places (pence).'
  if (mode === 'percent' && value > INCREMENT_PERCENT_MAX)
    return `Enter a percentage of ${INCREMENT_PERCENT_MAX} or less.`
  const result = applyIncrement(current, mode, text)
  if (!result || result.difference <= 0)
    return 'The increase is too small to change the salary.'
  if (result.newSalary > SALARY_MAX) return 'The new salary is larger than can be saved.'
  return null
}
