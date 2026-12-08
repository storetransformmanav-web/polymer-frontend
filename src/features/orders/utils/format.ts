import type { BadgeTone } from '../../../components/ui/Badge.tsx'
import type { OrderListItem } from '../../../lib/api/endpoints.ts'
import { storeDateKey } from '../../../lib/storeTime.ts'

/** "PARTIALLY_REFUNDED" → "Partially refunded". */
export function humanize(value: string | null | undefined): string {
  if (!value) return ''
  const words = value.replace(/[_-]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const FINANCIAL_TONES: Record<string, BadgeTone> = {
  PAID: 'success',
  PENDING: 'warning',
  PARTIALLY_PAID: 'warning',
  DUE: 'warning',
  UNPAID: 'warning',
  EXPIRED: 'danger',
  AUTHORIZED: 'default',
  PARTIALLY_REFUNDED: 'warning',
  REFUNDED: 'neutral',
  VOIDED: 'danger',
}

const FULFILLMENT_TONES: Record<string, BadgeTone> = {
  FULFILLED: 'success',
  PARTIALLY_FULFILLED: 'warning',
  UNFULFILLED: 'neutral',
  ON_HOLD: 'danger',
  SCHEDULED: 'default',
}

const ORDER_STATUS_TONES: Record<string, BadgeTone> = {
  open: 'success',
  archived: 'neutral',
  cancelled: 'danger',
}

export const orderStatusTone = (status: string | null | undefined): BadgeTone =>
  (status && ORDER_STATUS_TONES[status.toLowerCase()]) || 'neutral'

export const financialTone = (status: string | null | undefined): BadgeTone =>
  (status && FINANCIAL_TONES[status.toUpperCase()]) || 'neutral'

export const fulfillmentTone = (status: string | null | undefined): BadgeTone =>
  (status && FULFILLMENT_TONES[status.toUpperCase()]) || 'neutral'

/** The order's overall state as one pill: cancelled, completed (fulfilled and paid) or still open. */
export function orderStatus(
  order: Pick<OrderListItem, 'cancelled_at' | 'financial_status' | 'fulfillment_status'>,
): { label: string; tone: BadgeTone } {
  if (order.cancelled_at) return { label: 'Cancelled', tone: 'danger' }
  const fulfilled = (order.fulfillment_status ?? '').toUpperCase() === 'FULFILLED'
  const paid = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(
    (order.financial_status ?? '').toUpperCase(),
  )
  return fulfilled && paid
    ? { label: 'Completed', tone: 'success' }
    : { label: 'Open', tone: 'warning' }
}

/**
 * The day a link's `from` / `to` stands for, as the page's date picker holds it (`YYYY-MM-DD`):
 * a day as it is; a time without a zone is store time, so its day is its first ten characters;
 * a time with a zone (`Z`, `+01:00`) is the store's calendar day it falls on. Anything else is ''.
 */
export function linkDay(value: string | null | undefined): string {
  const text = (value ?? '').trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
  if (!/^\d{4}-\d{2}-\d{2}T/.test(text)) return ''
  return /(Z|[+-]\d{2}:?\d{2})$/i.test(text) ? storeDateKey(text) : text.slice(0, 10)
}

/** The backend's `is_cancelled`; only an answer without it is judged by `cancelled_at`. */
export const isCancelled = (
  order: Pick<OrderListItem, 'is_cancelled' | 'cancelled_at'>,
): boolean => order.is_cancelled ?? Boolean(order.cancelled_at)

/** The order number as the page shows it: `order_number` (17516), not the name ("#17516"). */
export function orderLabel(order: Pick<OrderListItem, 'order_number' | 'name'>): string {
  return order.order_number != null
    ? String(order.order_number)
    : order.name.replace(/^#/, '')
}

/**
 * The order's customer, from the `customer` object only — its name and email. An order
 * with no customer in the CRM (a guest checkout: every field null) has none, and the
 * email the order was placed with is not passed off as the customer's.
 */
export function orderCustomer(
  order: Pick<OrderListItem, 'customer'>,
): { name: string; email: string } | null {
  const name = order.customer?.full_name?.trim() ?? ''
  const email = order.customer?.email?.trim() ?? ''
  if (!name && !email) return null
  // With no name, the email is what identifies them (and is not shown twice).
  return name ? { name, email } : { name: email, email: '' }
}

/** What a linked customer or product page is opened as, inside the Orders page. */
export type LinkedKind = 'customer' | 'product'

/**
 * The address of the order's customer **inside the Orders page** (`/orders/customer/<id>`:
 * their details open in place, with a tab, like an order does), or null for a guest checkout
 * that has no customer in the CRM.
 */
export function customerPath(order: Pick<OrderListItem, 'customer'>): string | null {
  const id = order.customer?.id?.trim()
  return id ? `/orders/customer/${encodeURIComponent(id)}` : null
}

/** A product's details inside the Orders page (`/orders/product/<id>`). */
export function productPath(id: string): string {
  return `/orders/product/${encodeURIComponent(id)}`
}

/** Has a refund been made (a total above zero)? */
export function hasRefund(order: Pick<OrderListItem, 'total_refunded'>): boolean {
  return Number.parseFloat(order.total_refunded ?? '0') > 0
}

/** What the order is called in its address and in the API's `{ref}`: the number, else the id. */
export function orderRef(order: Pick<OrderListItem, 'order_number' | 'id'>): string {
  return order.order_number != null ? String(order.order_number) : order.id
}

/** The details page of an order by its reference and store (two stores can share a number). */
export function orderPathFor(ref: string, shop?: string | null): string {
  return `/orders/${encodeURIComponent(ref)}${shop ? `?shop=${encodeURIComponent(shop)}` : ''}`
}

/** The details page of an order — its number, and its store when known. */
export function orderPath(
  order: Pick<OrderListItem, 'order_number' | 'id' | 'shop'>,
): string {
  return orderPathFor(orderRef(order), order.shop?.key)
}

/** The lines of a postal address, whichever parts exist ("1 Example Street", "Exampletown AB1 2CD"…). */
export function formatAddressLines(
  address:
    | {
        address1?: string | null
        address2?: string | null
        city?: string | null
        province?: string | null
        zip?: string | null
        country?: string | null
      }
    | null
    | undefined,
): string[] {
  if (!address) return []
  return [
    address.address1,
    address.address2,
    [address.city, address.zip].filter(Boolean).join(' '),
    address.province,
    address.country,
  ].filter((line): line is string => Boolean(line && line.trim()))
}

/**
 * The plain values of a record whose shape isn't documented (a refund, a fulfillment…):
 * its text, number and yes/no fields, with readable names. Nested values are left out.
 */
export function recordFields(record: Record<string, unknown>): [string, string][] {
  return Object.entries(record).flatMap(([key, value]) => {
    if (value === null || value === undefined || value === '') return []
    if (typeof value === 'string' || typeof value === 'number') {
      return [[humanize(key), String(value)] as [string, string]]
    }
    if (typeof value === 'boolean') {
      return [[humanize(key), value ? 'Yes' : 'No'] as [string, string]]
    }
    return []
  })
}

/**
 * The order's edit page in the Shopify admin —
 * `https://admin.shopify.com/store/<store>/orders/<shopify order id>` — or null when it can't be
 * worked out (no `*.myshopify.com` address for the order's store, or an id that isn't a plain
 * positive number). The store name is the part of that address before `.myshopify.com`; nothing
 * about the store is written in the app.
 */
export function shopifyAdminOrderUrl(
  shop: { domain?: string | null } | null | undefined,
  shopifyId: number | null | undefined,
): string | null {
  const match = /^([a-z0-9][a-z0-9-]*)\.myshopify\.com$/i.exec(
    (shop?.domain ?? '').trim(),
  )
  if (!match || !Number.isSafeInteger(shopifyId) || (shopifyId as number) <= 0)
    return null
  return `https://admin.shopify.com/store/${match[1].toLowerCase()}/orders/${shopifyId}`
}
