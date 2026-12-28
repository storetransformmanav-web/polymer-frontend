import { formatDateTimeAmPm } from '../../../lib/format.ts'
import type { PriceKind } from '../../../lib/api/pricing.ts'

/** Where the page lives (Shopify Management → Price controlling). */
export const LIST_PATH = '/price-controlling'

/** The address of one list: `/…/<code>` for a price list, `/…/customer/<code>` for a customer's prices. */
export function listPath(code: string, kind: PriceKind): string {
  const base = kind === 'customer' ? `${LIST_PATH}/customer` : LIST_PATH
  return `${base}/${encodeURIComponent(code)}`
}

const decode = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** The rest of the address after the page's own (`<code>` or `customer/<code>`) → which list is open. */
export function parseListAddress(
  splat: string | undefined,
): { code: string; kind: PriceKind } | null {
  if (!splat) return null
  if (splat.startsWith('customer/')) {
    const code = decode(splat.slice('customer/'.length))
    return code ? { code, kind: 'customer' } : null
  }
  return { code: decode(splat), kind: 'list' }
}

export const tabKey = (code: string, kind: PriceKind) => `${kind}:${code}`

/** £1,234.50 — the answer names the currency; GBP when it does not. */
export function money(value: number | null, currency = 'GBP'): string {
  if (value === null) return '—'
  try {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(value)
  } catch {
    return value.toFixed(2)
  }
}

export const percent = (value: number | null): string =>
  value === null ? '—' : `${value.toFixed(1)}%`

export const dateTime = (value: string | null): string =>
  value ? formatDateTimeAmPm(value) : '—'

/** "fixed" → "Fixed price"; the API's own method words, put into plain words. */
export function methodLabel(method: string): string {
  if (method === 'fixed') return 'Fixed price'
  if (method === 'percentage') return 'Percentage'
  if (method === 'amount') return 'Amount (GBP)'
  return method ? method.replace(/[_-]+/g, ' ') : '—'
}

/** Codes typed or pasted: split on commas, semicolons, spaces and new lines; repeats dropped. */
export function parseCodes(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/[\s,;]+/)
        .map((code) => code.trim())
        .filter(Boolean),
    ),
  ]
}
