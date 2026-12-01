import type { BadgeTone } from '../../../components/ui/Badge.tsx'
import { ApiError } from '../../../lib/api/ApiError.ts'
import type {
  DeclineReason,
  Disposition,
  ReturnLine,
  ReturnRecord,
  ReturnStatus,
} from '../../../lib/api/returns.ts'
import { formatDateTime, formatPrice } from '../../../lib/format.ts'
import { getStoreTimeZone } from '../../../lib/storeTime.ts'

/** "return_period_ended" → "Return period ended". */
export function humanize(value: string | null | undefined): string {
  if (!value) return ''
  const words = value.replace(/[_-]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** Shopify's return statuses, in Shopify's words and the design's colours. */
const STATUS_TONES: Record<ReturnStatus, BadgeTone> = {
  REQUESTED: 'default',
  OPEN: 'warning',
  CLOSED: 'neutral',
  DECLINED: 'danger',
  CANCELED: 'danger',
}

export const statusTone = (status: string): BadgeTone =>
  STATUS_TONES[status as ReturnStatus] ?? 'neutral'

/** The design's pill colours: a request is blue, a finished return is grey. */
export type PillTone = BadgeTone | 'info'

export const statusPillTone = (status: string): PillTone =>
  status === 'REQUESTED' ? 'info' : statusTone(status)

/** The order's return status, named as Shopify admin names it. */
const ORDER_RETURN_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  RETURN_REQUESTED: { label: 'Return requested', tone: 'warning' },
  IN_PROGRESS: { label: 'In progress', tone: 'warning' },
  INSPECTION_COMPLETE: { label: 'Inspection complete', tone: 'default' },
  RETURNED: { label: 'Returned', tone: 'success' },
  RETURN_FAILED: { label: 'Return failed', tone: 'danger' },
}

/** The pill beside the order's number; null when the order has no return. */
export function orderReturnStatus(
  status: string | null | undefined,
): { label: string; tone: BadgeTone } | null {
  const key = status?.trim().toUpperCase()
  if (!key || key === 'NO_RETURN') return null
  return ORDER_RETURN_STATUS[key] ?? { label: humanize(key), tone: 'neutral' }
}

export const DECLINE_REASON_LABELS: Record<DeclineReason, string> = {
  return_period_ended: 'Return period ended',
  final_sale: 'Final sale',
  other: 'Other',
}

export const DISPOSITION_LABELS: Record<Disposition, string> = {
  restocked: 'Restock',
  not_restocked: 'Don’t restock (damaged)',
  missing: 'Missing',
}

export const money = (value: number | null, currency?: string | null) =>
  formatPrice(value, currency)

export const when = (iso: string | null) => (iso ? formatDateTime(iso) : '')

/** "26 Nov" (with the year when it isn't this one), on the store's clock. */
export function shortDay(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const timeZone = getStoreTimeZone()
  const year = (value: Date) =>
    new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric' }).format(value)
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: 'numeric',
    month: 'short',
    ...(year(date) === year(new Date()) ? {} : { year: 'numeric' }),
  }).format(date)
}

/** "shopify_payments" → "Shopify Payments", for "Original payment (…)". */
export const gatewayName = (gateway: string) =>
  gateway
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')

/** Units of a line that are not processed yet (the backend's figure, else quantity − refunded). */
export const unprocessedUnits = (line: ReturnLine): number =>
  Math.max(0, line.unprocessed ?? line.quantity - (line.refunded ?? 0))

/** Units of a line that are not back in stock yet. */
export const unrestockedUnits = (line: ReturnLine): number =>
  Math.max(0, line.quantity - (line.restocked ?? 0))

/** A line's restock column: Waiting, "1 of 2" or Restocked. */
export function restockState(line: ReturnLine): { label: string; tone: BadgeTone } {
  const done = line.restocked ?? 0
  if (done <= 0) return { label: 'Waiting', tone: 'neutral' }
  return done >= line.quantity
    ? { label: 'Restocked', tone: 'success' }
    : { label: `${done} of ${line.quantity} restocked`, tone: 'warning' }
}

/** A line's refund column: Not yet, "1 of 2" or Refunded. */
export function refundState(line: ReturnLine): { label: string; tone: BadgeTone } {
  const done = line.refunded ?? 0
  if (done <= 0) return { label: 'Not yet', tone: 'neutral' }
  return done >= line.quantity
    ? { label: 'Refunded', tone: 'success' }
    : { label: `${done} of ${line.quantity} refunded`, tone: 'warning' }
}

/** Who made it, in the design's words: "Claudia (CRM)", "Customer (website)", "Shopify admin". */
export function createdBy(record: ReturnRecord, crm = 'CRM'): string {
  const place = record.createdIn?.toLowerCase()
  const name = record.createdByName
  if (place === 'crm') return name ? `${name} (${crm})` : crm
  // A return still "requested" is one the customer asked for on the website.
  if (record.status === 'REQUESTED') return 'Customer (website)'
  if (place === 'shopify') return name ? `${name} (Shopify admin)` : 'Shopify admin'
  return name ?? (place ? humanize(place) : '')
}

/** "#18375-R1" with one #, however the backend writes the name. */
export const returnTitle = (record: ReturnRecord) =>
  record.name.startsWith('#') ? record.name : `#${record.name}`

/**
 * After a change that moves money (or any change), did we get an answer? With no answer (a time
 * out, a dropped connection) or a server fault, Shopify **may have done it** — the screen must say
 * so rather than invite a second go. 503 means "not set up": nothing was done.
 */
export function outcomeUnknown(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true
  if (error.code === 'ERR_CREDENTIAL_IN_URL') return false
  return error.status === undefined || (error.status >= 500 && error.status !== 503)
}

/** A new random value for the refund's `Idempotency-Key` header (a UUID). */
export function newIdempotencyKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  // `randomUUID` needs a secure page (not http://<ip>:5173); the random bytes do not.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
