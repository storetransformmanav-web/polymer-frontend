import { z } from 'zod'
import { ApiError } from './ApiError.ts'

/**
 * Returns and refunds: the types, the request bodies and the readers of the answers. The paths and
 * the requests themselves are in `endpoints.ts` (`ENDPOINTS.returns`, `api.returns`).
 *
 * The API guide names every request body exactly, but only some fields of the answers, so the
 * answers are read leniently (likely other names are accepted, numbers may arrive as text). Two
 * rules: **a read that can't be understood says so** (never an empty screen that looks like "no
 * returns"), and **an answer to a change never fails** — the change has already happened (money
 * may have moved), so an unreadable `result.return` is just left out and the screen re-reads.
 */

export const RETURN_STATUSES = [
  'REQUESTED',
  'OPEN',
  'CLOSED',
  'DECLINED',
  'CANCELED',
] as const
export type ReturnStatus = (typeof RETURN_STATUSES)[number]

export const RETURN_CREATED_IN = ['crm', 'shopify'] as const
export const DECLINE_REASONS = ['return_period_ended', 'final_sale', 'other'] as const
export type DeclineReason = (typeof DECLINE_REASONS)[number]
export const DISPOSITIONS = ['restocked', 'not_restocked', 'missing'] as const
export type Disposition = (typeof DISPOSITIONS)[number]
export const REFUND_TARGETS = ['original_payment', 'store_credit'] as const
export type RefundTarget = (typeof REFUND_TARGETS)[number]

/** A change is one Shopify call and then a re-read ("a few seconds"): the usual 15 s is too short. */
export const RETURN_WRITE_TIMEOUT_MS = 90_000
/** A call that asks Shopify but saves nothing (returnable items, calculations, `refresh=true`). */
export const RETURN_ASK_TIMEOUT_MS = 45_000

// --- Requests ---------------------------------------------------------------------

/** Query parameters of `GET /returns`. */
export interface ReturnListParams {
  status?: ReturnStatus
  search?: string
  created_in?: (typeof RETURN_CREATED_IN)[number]
  days?: number
  date_from?: string
  date_to?: string
  sort?: string
  order?: 'asc' | 'desc'
  page?: number
  page_size?: number
  shop?: string
}

export interface ReturnCreateLine {
  /** From `GET /orders/{ref}/returnable`, sent back exactly as it came. */
  fulfillment_line_item_id: number | string
  quantity: number
  reason?: string
  note?: string
  restocking_fee_percent?: number
}

/** The body of `…/returns/calculate` and of `…/returns` (create). */
export interface ReturnCreateBody {
  lines: ReturnCreateLine[]
  return_shipping_fee?: number
  notify_customer?: boolean
}

export interface ReturnDeclineBody {
  reason: DeclineReason
  note?: string
  notify_customer?: boolean
}

/** At least one of `label_url` and `tracking_number`; links must be https. */
export interface ReturnLabelBody {
  label_url?: string
  tracking_number?: string
  tracking_url?: string
  notify_customer?: boolean
}

export interface ReturnLineAction {
  /** `lines[].id` of the return. */
  line_id: string
  quantity: number
  disposition: Disposition
  /** Left out: the main warehouse. */
  location_id?: number | string
}

export interface ShippingRefund {
  full: boolean
  amount: number | null
}

/** The body of `…/process/calculate` and `…/process`. `{}` = everything still to process. */
export interface ReturnProcessBody {
  lines?: ReturnLineAction[] | null
  refund_shipping?: ShippingRefund
  refund_to?: RefundTarget
  /** Lower than Shopify suggests, never higher; null = Shopify's figure. */
  amount?: number | null
  note?: string
  notify_customer?: boolean
}

export interface RefundLine {
  /** The order line's id (the order page's items). */
  line_item_id: string
  quantity: number
  restock: boolean
}

/** The body of `…/refunds/calculate` (no `amount`, `refund_to`) and of `…/refunds`. */
export interface RefundBody {
  lines?: RefundLine[]
  shipping?: ShippingRefund
  full_refund?: boolean
  amount?: number | null
  refund_to?: RefundTarget
  note?: string
  notify_customer?: boolean
}

// --- Answers: the pieces ------------------------------------------------------------

type Loose = Record<string, unknown>

const isRecord = (value: unknown): value is Loose =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The first of these names that holds something. */
function pick(record: Loose, ...names: string[]): unknown {
  for (const name of names) {
    const value = record[name]
    if (value !== undefined && value !== null && value !== '') return value
  }
  return undefined
}

function text(value: unknown): string | null {
  if (typeof value === 'string') return value.trim() || null
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : null
}

/** A number, from a number, text ("47.40") or a Shopify money object (`{ amount }`). */
export function readNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string') {
    if (value.trim() === '') return null
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return isRecord(value) ? readNumber(value.amount) : null
}

const records = (value: unknown): Loose[] =>
  Array.isArray(value) ? value.filter(isRecord) : []

const words = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []

const returnLineSchema = z.object({
  id: z.string(),
  title: z.string(),
  variantTitle: z.string().nullable(),
  sku: z.string().nullable(),
  imageUrl: z.string().nullable(),
  quantity: z.number(),
  restocked: z.number().nullable(),
  refunded: z.number().nullable(),
  unprocessed: z.number().nullable(),
  reason: z.string().nullable(),
  note: z.string().nullable(),
  restockingFeePercent: z.number().nullable(),
  amount: z.number().nullable(),
})
export type ReturnLine = z.infer<typeof returnLineSchema>

function toLine(raw: Loose): unknown {
  return {
    id: text(pick(raw, 'id', 'line_id')) ?? undefined,
    title: text(pick(raw, 'title', 'product_title', 'name')) ?? 'Item',
    variantTitle: text(pick(raw, 'variant_title')),
    sku: text(pick(raw, 'sku')),
    imageUrl: text(pick(raw, 'image_url', 'image')),
    quantity: readNumber(pick(raw, 'quantity')) ?? 0,
    restocked: readNumber(pick(raw, 'restocked_quantity')),
    refunded: readNumber(pick(raw, 'refunded_quantity')),
    unprocessed: readNumber(pick(raw, 'unprocessed_quantity')),
    reason: text(pick(raw, 'reason_label', 'reason_name', 'reason')),
    note: text(pick(raw, 'reason_note', 'customer_note', 'note')),
    restockingFeePercent: readNumber(pick(raw, 'restocking_fee_percent')),
    amount: readNumber(pick(raw, 'refund_amount', 'amount', 'subtotal', 'total')),
  }
}

export interface ReturnLabel {
  labelUrl: string | null
  trackingNumber: string | null
  trackingUrl: string | null
  carrier: string | null
  createdAt: string | null
}

export interface ReturnRefund {
  total: number | null
  createdAt: string | null
  note: string | null
}

export interface ReturnRecord {
  id: string
  /** "#18375-R1". */
  name: string
  orderId: string | null
  orderName: string | null
  orderNumber: string | null
  shopKey: string | null
  shopName: string | null
  currency: string | null
  customerName: string | null
  status: string
  totalQuantity: number
  /** How many lines the return has, when the answer says (a list row may carry no lines). */
  lineCount: number | null
  createdIn: string | null
  createdByName: string | null
  createdAt: string | null
  lines: ReturnLine[]
  labels: ReturnLabel[]
  refunds: ReturnRefund[]
  /** The buttons Shopify allows now: the screen shows exactly these. */
  actions: string[]
  restockedQuantity: number | null
  /** What has been refunded for it; null when nothing has (or the answer doesn't say). */
  refundedTotal: number | null
  returnShippingFee: number | null
  declineReason: string | null
  note: string | null
}

const recordCoreSchema = z.object({
  id: z.string().min(1),
  status: z.string().min(1),
})

const sum = (values: (number | null)[]): number | null => {
  const known = values.filter((value): value is number => value !== null)
  return known.length > 0 ? known.reduce((total, value) => total + value, 0) : null
}

/** One return, or null when it isn't recognisably one (no id or status). */
export function parseReturn(value: unknown): ReturnRecord | null {
  if (!isRecord(value)) return null
  const core = recordCoreSchema.safeParse({
    id: text(pick(value, 'id', 'return_id')) ?? '',
    status: text(value.status) ?? '',
  })
  if (!core.success) return null

  const lines: ReturnLine[] = []
  for (const raw of records(value.lines ?? value.line_items)) {
    const line = returnLineSchema.safeParse(toLine(raw))
    // A line without an id can't be restocked or processed: the whole return is unreadable.
    if (!line.success) return null
    lines.push(line.data)
  }

  const order = isRecord(value.order) ? value.order : {}
  const shop = isRecord(value.shop) ? value.shop : {}
  const customer = isRecord(value.customer)
    ? value.customer
    : isRecord(order.customer)
      ? order.customer
      : {}
  const refunds = records(value.refunds).map((refund) => ({
    total: readNumber(pick(refund, 'total_refunded', 'total', 'amount')),
    createdAt: text(pick(refund, 'created_at', 'processed_at', 'shopify_created_at')),
    note: text(refund.note),
  }))
  const orderNumber =
    text(pick(value, 'order_number')) ?? text(pick(order, 'order_number'))

  return {
    id: core.data.id,
    status: core.data.status.toUpperCase(),
    name: text(value.name) ?? core.data.id,
    orderId: text(pick(value, 'order_id')) ?? text(order.id),
    orderName: text(pick(value, 'order_name')) ?? text(order.name),
    orderNumber,
    shopKey:
      text(shop.key) ??
      text(value.shop_key) ??
      (isRecord(value.shop) ? null : text(value.shop)),
    shopName: text(shop.name) ?? text(value.shop_name),
    currency: text(pick(value, 'currency')) ?? text(shop.currency),
    customerName:
      text(value.customer_name) ??
      text(pick(customer, 'full_name', 'name', 'email')) ??
      text(value.customer),
    totalQuantity:
      readNumber(value.total_quantity) ?? sum(lines.map((line) => line.quantity)) ?? 0,
    lineCount: readNumber(value.lines_count) ?? (lines.length > 0 ? lines.length : null),
    createdIn: text(value.created_in),
    createdByName: text(value.created_by_name),
    createdAt: text(
      pick(value, 'created_at', 'shopify_created_at', 'requested_at', 'opened_at'),
    ),
    lines,
    labels: records(value.labels).map((label) => ({
      labelUrl: text(pick(label, 'label_url', 'url', 'label_file_url')),
      trackingNumber: text(pick(label, 'tracking_number', 'number')),
      trackingUrl: text(label.tracking_url),
      carrier: text(pick(label, 'carrier', 'carrier_name', 'tracking_company')),
      createdAt: text(label.created_at),
    })),
    refunds,
    actions: words(value.actions).map((action) => action.toLowerCase()),
    restockedQuantity:
      readNumber(value.restocked_quantity) ?? sum(lines.map((line) => line.restocked)),
    refundedTotal:
      readNumber(pick(value, 'total_refunded', 'refunded_total')) ??
      sum(refunds.map((refund) => refund.total)),
    returnShippingFee: readNumber(value.return_shipping_fee),
    declineReason: text(value.decline_reason),
    note: text(pick(value, 'decline_note', 'note')),
  }
}

/** "The … answer was not in the expected form" — said, never shown as an empty screen. */
const unreadable = (what: string) =>
  new ApiError(
    `The ${what} answer was not in the expected form, so it can't be shown. Please tell the developer.`,
  )

const messageOf = (data: unknown): string =>
  isRecord(data) ? (text(data.message) ?? '') : ''

/** `{ code, status, message, <key> }` — the data under its key. */
function payload(data: unknown, key: string, what: string): unknown {
  if (!isRecord(data) || data[key] === undefined || data[key] === null) {
    throw unreadable(what)
  }
  return data[key]
}

function readReturnArray(value: unknown, what: string): ReturnRecord[] {
  if (!Array.isArray(value)) throw unreadable(what)
  return value.map((item) => {
    const record = parseReturn(item)
    if (!record) throw unreadable(what)
    return record
  })
}

/** `GET /returns/{ref}` → `return`. */
export function readReturn(data: unknown): ReturnRecord {
  const record = parseReturn(payload(data, 'return', 'return'))
  if (!record) throw unreadable('return')
  return record
}

/** `GET /orders/{ref}/returns` → `returns`. */
export function readOrderReturns(data: unknown): ReturnRecord[] {
  const value = payload(data, 'returns', "order's returns")
  return readReturnArray(
    isRecord(value) ? (value.items ?? value.returns) : value,
    "order's returns",
  )
}

export interface ReturnListResult {
  items: ReturnRecord[]
  /** How many there are per status (upper case), as sent; `ALL` when the answer says. */
  counts: Record<string, number>
  page: number
  pageSize: number
  total: number
  totalPages: number
}

function readCounts(value: unknown): Record<string, number> {
  const counts: Record<string, number> = {}
  if (Array.isArray(value)) {
    for (const row of records(value)) {
      const status = text(row.status)
      const count = readNumber(row.count)
      if (status && count !== null) counts[status.toUpperCase()] = count
    }
  } else if (isRecord(value)) {
    for (const [key, raw] of Object.entries(value)) {
      const count = readNumber(raw)
      if (count !== null) counts[key.toUpperCase()] = count
    }
  }
  return counts
}

/** `GET /returns` → `returns`, with `counts` and the paging beside it (or inside it). */
export function readReturnList(
  data: unknown,
  asked: { page: number; pageSize: number },
): ReturnListResult {
  const value = payload(data, 'returns', 'returns list')
  const outer = data as Loose
  const inner = isRecord(value) ? value : {}
  const source: Loose = {
    ...outer,
    ...(isRecord(outer.pagination) ? outer.pagination : {}),
    ...inner,
  }
  const items = readReturnArray(
    isRecord(value) ? (inner.items ?? inner.returns) : value,
    'returns list',
  )
  const pageSize = readNumber(source.page_size) ?? asked.pageSize
  const page = readNumber(source.page) ?? asked.page
  const total = readNumber(source.total) ?? (page - 1) * pageSize + items.length
  return {
    items,
    counts: readCounts(source.counts),
    page,
    pageSize,
    total,
    totalPages:
      readNumber(source.total_pages) ?? Math.max(1, Math.ceil(total / pageSize)),
  }
}

export interface ReturnableItem {
  fulfillmentLineItemId: number | string
  title: string
  variantTitle: string | null
  sku: string | null
  imageUrl: string | null
  price: number | null
  quantityReturnable: number
}

export interface ReturnReason {
  /** The handle that is sent back (`received-the-wrong-item`). */
  value: string
  label: string
}

export interface Returnable {
  items: ReturnableItem[]
  reasons: ReturnReason[]
  currency: string | null
}

const returnableItemSchema = z.object({
  fulfillmentLineItemId: z.union([z.number(), z.string().min(1)]),
  title: z.string(),
  variantTitle: z.string().nullable(),
  sku: z.string().nullable(),
  imageUrl: z.string().nullable(),
  price: z.number().nullable(),
  quantityReturnable: z.number(),
})

function humanizeHandle(handle: string): string {
  const spaced = handle.replace(/[_-]+/g, ' ').trim().toLowerCase()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

function readReason(value: unknown): ReturnReason | null {
  if (typeof value === 'string') {
    return value ? { value, label: humanizeHandle(value) } : null
  }
  if (!isRecord(value)) return null
  const handle = text(pick(value, 'handle', 'value', 'code', 'reason', 'id'))
  if (!handle) return null
  return {
    value: handle,
    label: text(pick(value, 'name', 'label', 'title')) ?? humanizeHandle(handle),
  }
}

/** `GET /orders/{ref}/returnable` → `returnable`. */
export function readReturnable(data: unknown): Returnable {
  const value = payload(data, 'returnable', 'returnable items')
  const body: Loose = isRecord(value) ? value : { items: value }
  const list = body.items ?? body.lines ?? body.line_items ?? body.fulfillments
  if (!Array.isArray(list)) throw unreadable('returnable items')
  // The items may come grouped by delivery (fulfilment): the groups' own lines are the items.
  const flat = records(list).flatMap((entry) => {
    if (entry.fulfillment_line_item_id !== undefined) return [entry]
    const nested = entry.items ?? entry.lines ?? entry.line_items
    return Array.isArray(nested) ? records(nested) : [entry]
  })
  const items = flat.map((raw) => {
    const parsed = returnableItemSchema.safeParse({
      fulfillmentLineItemId: raw.fulfillment_line_item_id,
      title: text(pick(raw, 'title', 'product_title', 'name')) ?? 'Item',
      variantTitle: text(raw.variant_title),
      sku: text(raw.sku),
      imageUrl: text(pick(raw, 'image_url', 'image')),
      price: readNumber(pick(raw, 'price', 'unit_price', 'discounted_price')),
      quantityReturnable: readNumber(
        pick(raw, 'quantity_returnable', 'returnable_quantity'),
      ),
    })
    if (!parsed.success) throw unreadable('returnable items')
    return parsed.data
  })
  const reasons = (
    Array.isArray(body.reasons)
      ? body.reasons
      : isRecord(data) && Array.isArray(data.reasons)
        ? data.reasons
        : []
  ).flatMap((reason) => {
    const read = readReason(reason)
    return read ? [read] : []
  })
  return { items, reasons, currency: text(body.currency) }
}

// --- Calculations -------------------------------------------------------------------

export interface CalculationRow {
  key: string
  label: string
  value: number
  /** Taken off the refund (a fee). */
  deduction: boolean
}

export interface Calculation {
  /** Shopify's figures, in reading order, without the total and the most refundable. */
  rows: CalculationRow[]
  /** What Shopify would refund; null when the answer doesn't name it. */
  total: number | null
  maximum: number | null
  currency: string | null
  warnings: string[]
  message: string
}

const FIGURE_LABELS: Record<string, string> = {
  subtotal: 'Items',
  items: 'Items',
  items_subtotal: 'Items',
  items_total: 'Items',
  tax: 'VAT',
  total_tax: 'VAT',
  vat: 'VAT',
  items_tax: 'VAT on items',
  shipping: 'Delivery',
  delivery: 'Delivery',
  shipping_refund: 'Delivery',
  shipping_amount: 'Delivery',
  shipping_tax: 'VAT on delivery',
  restocking_fee: 'Restocking fee',
  restocking_fee_total: 'Restocking fee',
  return_shipping_fee: 'Return shipping fee',
}
const FIGURE_ORDER = Object.keys(FIGURE_LABELS)
const TOTAL_KEYS = [
  'expected_refund',
  'refund_total',
  'total_refund',
  'suggested_refund',
  'suggested_amount',
  'refund_amount',
  'total',
  'amount',
]
const MAXIMUM_KEYS = [
  'maximum_refundable',
  'max_refundable',
  'most_refundable',
  'maximum_refund',
]
/** Numbers in an answer that are not money. */
const NOT_MONEY = /(^|_)(id|quantity|count|percent|number)$/

/**
 * `…/calculate` → `calculation`. **Every figure is Shopify's**: nothing is added up here; the
 * money fields are shown as they came, under plain names.
 */
export function readCalculation(data: unknown): Calculation {
  const value = payload(data, 'calculation', 'calculation')
  if (!isRecord(value)) throw unreadable('calculation')
  const totalKey = TOTAL_KEYS.find((key) => readNumber(value[key]) !== null)
  const maximumKey = MAXIMUM_KEYS.find((key) => readNumber(value[key]) !== null)

  const rows: CalculationRow[] = Object.entries(value)
    .flatMap(([key, raw]) => {
      if (TOTAL_KEYS.includes(key) || MAXIMUM_KEYS.includes(key)) return []
      if (NOT_MONEY.test(key) || typeof raw === 'boolean') return []
      // Text that merely looks like a number (an id) is only money under a known name or with pence.
      if (
        typeof raw === 'string' &&
        !(key in FIGURE_LABELS) &&
        !/^-?\d+\.\d+$/.test(raw.trim())
      ) {
        return []
      }
      const amount = readNumber(raw)
      if (amount === null) return []
      return [
        {
          key,
          label: FIGURE_LABELS[key] ?? humanizeHandle(key),
          value: Math.abs(amount),
          deduction: /fee/.test(key),
        },
      ]
    })
    .sort((a, b) => {
      const rank = (key: string) => {
        const index = FIGURE_ORDER.indexOf(key)
        return index === -1 ? FIGURE_ORDER.length : index
      }
      return rank(a.key) - rank(b.key)
    })

  const total = totalKey ? readNumber(value[totalKey]) : null
  if (total === null && rows.length === 0) throw unreadable('calculation')
  return {
    rows,
    total,
    maximum: maximumKey ? readNumber(value[maximumKey]) : null,
    currency:
      text(value.currency) ??
      text(value.currency_code) ??
      (totalKey && isRecord(value[totalKey])
        ? text((value[totalKey] as Loose).currency_code)
        : null),
    warnings: [...words(value.warnings), ...(isRecord(data) ? words(data.warnings) : [])],
    message: messageOf(data),
  }
}

// --- Answers to changes -------------------------------------------------------------

export interface ReturnWriteResult {
  /** The backend's own words. */
  message: string
  /** E.g. "nothing is refunded; the amount owed goes down" for an unpaid account order. */
  warnings: string[]
  /** `result.return`, to redraw from; null when the answer has none (the screen re-reads). */
  return: ReturnRecord | null
}

/** Never throws: the change has already been made. */
export function readReturnWrite(data: unknown): ReturnWriteResult {
  const body = isRecord(data) ? data : {}
  const result = isRecord(body.result) ? body.result : {}
  return {
    message: messageOf(body) || (text(result.message) ?? ''),
    warnings: [...new Set([...words(body.warnings), ...words(result.warnings)])],
    return: parseReturn(result.return),
  }
}
