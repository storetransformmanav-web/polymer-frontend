import { formatCurrency } from '../../../lib/format.ts'

/**
 * Reading an amount of money typed into a payroll form (a payslip amount, an extra payment, a
 * salary). Only plain amounts are taken: digits with at most two decimal places, optionally with a
 * £ in front and commas between thousands ("£1,250.50"). Anything else — a minus sign, "1e3",
 * "0x10", three decimal places — is refused with a reason, so what is sent is exactly what was
 * meant. The backend still has the last word.
 */

const PLAIN = /^(\d+(\.\d{1,2})?|\.\d{1,2})$/
const THOUSANDS = /^\d{1,3}(,\d{3})+(\.\d+)?$/

/** The typed text without spaces, a £ in front or thousands commas; '' when nothing is typed. */
function compact(typed: string): string {
  let value = typed.trim().replace(/\s+/g, '').replace(/^£/, '')
  if (THOUSANDS.test(value)) value = value.replace(/,/g, '')
  return value
}

/** The amount typed: null when the box is empty, NaN when it is not a plain amount. */
export function parseMoney(typed: string): number | null {
  const value = compact(typed)
  if (value === '') return null
  return PLAIN.test(value) ? Number(value) : Number.NaN
}

export interface MoneyRules {
  /** Refuse an empty box, with this message. */
  required?: string
  /** `positive`: above 0 (a salary, an extra payment); `zero`: 0 or more (a tax figure). */
  min?: 'positive' | 'zero'
  /** The largest amount taken. */
  max?: number
  currency?: string
}

/** Why a typed amount can't be saved, or null when it can (an empty box is fine unless required). */
export function moneyError(typed: string, rules: MoneyRules = {}): string | null {
  const { required, min = 'zero', max, currency = 'GBP' } = rules
  const value = compact(typed)
  if (value === '') return required ?? null
  if (value.startsWith('-')) return 'Enter the amount without a minus sign.'
  if (/^\d*\.\d{3,}$/.test(value)) return 'Use at most two decimal places (pence).'
  if (!PLAIN.test(value)) return 'Enter numbers only, for example 1250.50.'
  const amount = Number(value)
  if (min === 'positive' && amount <= 0) return 'Enter an amount above 0.'
  if (max !== undefined && amount > max)
    return `Enter an amount of ${formatCurrency(max, currency)} or less.`
  return null
}
