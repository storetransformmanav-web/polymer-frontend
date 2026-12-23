/**
 * Shared formatting helpers. Generic (no feature knowledge), used by
 * both orders and products — keep new formatters here rather than
 * duplicating `Intl` calls per feature.
 */
import { formatStoreDate, getStoreTimeZone } from './storeTime.ts'

export function formatCurrency(amount: number, currency = 'GBP'): string {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(amount)
}

/**
 * Formats an amount the API sends as a decimal string (e.g. "170.00").
 * Returns an em dash when there's no usable number, and falls back to a
 * plain "CODE 12.30" if the currency code isn't one Intl recognises.
 */
export function formatPrice(
  value: string | number | null | undefined,
  currency?: string | null,
): string {
  const amount = typeof value === 'string' ? Number.parseFloat(value) : value
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '—'

  try {
    return formatCurrency(amount, currency || 'GBP')
  } catch {
    return `${currency} ${amount.toFixed(2)}`
  }
}

/**
 * The symbol a currency is written with ("GBP" → "£", "USD" → "$"), for the front of a money
 * box. An empty string when there is no currency; the code itself when Intl doesn't know it.
 */
export function currencySymbol(currency: string | null | undefined): string {
  if (!currency) return ''
  try {
    const parts = new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0)
    return parts.find((part) => part.type === 'currency')?.value ?? currency
  } catch {
    return currency
  }
}

/** "14 Oct 2026" — a day, as the store's calendar shows it (see `lib/storeTime.ts`). */
export function formatDate(isoString: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: getStoreTimeZone(),
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(isoString))
}

/**
 * "14 Oct 2026, 10:59" — a timestamp with its time, on the store's clock (24-hour), so it matches
 * what Shopify shows. For tooltips, "last seen" cells and every date-with-time on screen.
 */
export function formatDateTime(isoString: string): string {
  return formatStoreDate(isoString)
}

/**
 * "11 Nov 2026, 06:20 AM" — a timestamp with its time on the store's clock, **12-hour with AM / PM**.
 * The same moment `formatDateTime` shows in 24-hour form, for places that read better with AM / PM
 * (a lock's details header).
 */
export function formatDateTimeAmPm(isoString: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: getStoreTimeZone(),
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
    .format(new Date(isoString))
    .replace(/\s/g, ' ')
    .replace(/\b(am|pm)\b/i, (marker) => marker.toUpperCase())
}

/**
 * "11 Nov 2026, 06:20 AM GMT" — `formatDateTimeAmPm` followed by the store clock's time-zone name
 * (GMT / BST for a UK store), so the reader knows which clock the time is on.
 */
export function formatDateTimeZone(isoString: string): string {
  const date = new Date(isoString)
  const zone =
    new Intl.DateTimeFormat('en-GB', {
      timeZone: getStoreTimeZone(),
      timeZoneName: 'short',
    })
      .formatToParts(date)
      .find((part) => part.type === 'timeZoneName')?.value ?? ''
  return zone ? `${formatDateTimeAmPm(isoString)} ${zone}` : formatDateTimeAmPm(isoString)
}

/** "14 Oct 2026, 11:04:03" — down to the second, for log entries; on the store's clock. */
export function formatTimestamp(isoString: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: getStoreTimeZone(),
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(isoString))
}

/** "Priya Shah" → "PS": up to two initials, ignoring extra spaces. */
export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}
