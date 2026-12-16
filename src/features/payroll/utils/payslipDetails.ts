import { formatCurrency } from '../../../lib/format.ts'
import { formatDay } from './payslipView.ts'

/**
 * The payslip's extra blocks (address, period, company, year to date, settings groups) have no
 * documented shape, so they are shown as they come: a name in words and the value as sent.
 */

export const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

const SHORT: Record<string, string> = {
  ni: 'NI',
  paye: 'PAYE',
  vat: 'VAT',
  utr: 'UTR',
  id: 'ID',
}

/** `employer_ni` → "Employer NI". */
export function fieldLabel(key: string): string {
  const words = key.split('_').map((word) => SHORT[word] ?? word)
  const plain = words.join(' ')
  return plain.charAt(0).toUpperCase() + plain.slice(1)
}

/** One value in words; '' when there is nothing to show. `money` writes numbers in the currency. */
export function detailText(value: unknown, money = '', joiner = ', '): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number')
    return money ? formatCurrency(value, money) : String(value)
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'string')
    return /^\d{4}-\d{2}-\d{2}/.test(value) ? formatDay(value) : value.trim()
  const parts = Array.isArray(value) ? value : Object.values(value)
  return parts
    .map((part) => detailText(part, money, joiner))
    .filter(Boolean)
    .join(joiner)
}

/** An object's fields as [name, value]; a `<key>_text` the backend wrote wins over the number. */
export function detailRows(value: unknown, money = ''): [string, string][] {
  const source = record(value)
  return Object.entries(source).flatMap(([key, entry]): [string, string][] => {
    if (key.endsWith('_text') && key.slice(0, -5) in source) return []
    const written = source[`${key}_text`]
    const shown = (typeof written === 'string' && written) || detailText(entry, money)
    return shown ? [[fieldLabel(key.replace(/_text$/, '')), shown]] : []
  })
}
