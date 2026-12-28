import { z } from 'zod'
import { schemaDetail } from '../errorDetail.ts'
import { ApiError } from './ApiError.ts'
import { toNumber } from './invoices.ts'

/**
 * Shopify Management → Price controlling — `/api/pricing/lists…`. The shapes are the backend's documented ones,
 * read leniently (amounts may arrive as text and become numbers, a missing field becomes empty) so one
 * odd value never fails a page. **Nothing here is data**: codes, names, prices, flags and messages all
 * come from the answers.
 */

/** The two kinds of list the API holds: a price list, or a customer's own prices. */
export const PRICE_KINDS = ['list', 'customer'] as const
export type PriceKind = (typeof PRICE_KINDS)[number]

/** How a price is set (the API's own words): the value is the price, a percentage, or an amount in GBP. */
export const PRICE_METHODS = ['fixed', 'percentage', 'amount'] as const
export type PriceMethod = (typeof PRICE_METHODS)[number]

export const PRICING_MAX_PAGE_SIZE = 200
/** Most prices one `PUT …/prices` call takes. */
export const PRICING_MAX_PRICES_PER_CALL = 500

/** Query of `GET /api/pricing/lists` (empty ones left out). */
export type PriceListParams = Partial<Record<string, string | number | boolean>>
/** Query of `GET /api/pricing/lists/{code}/prices` (empty ones left out). */
export type PricesParams = Partial<Record<string, string | number | boolean>>

export interface PriceInput {
  sku: string
  method: PriceMethod
  value: number
  min_qty?: number
}

const text = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((value) =>
    value === null || value === undefined ? '' : String(value).trim(),
  )
const date = text.transform((value) => value || null)
const amount = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((value) => toNumber(value))
const count = amount.transform((value) => value ?? 0)
const flag = z
  .union([z.boolean(), z.number(), z.string()])
  .nullish()
  .transform(
    (value) => value === true || value === 1 || value === 'true' || value === '1',
  )

const listSchema = z
  .object({
    kind: text,
    code: text,
    name: text,
    is_active: flag,
    source: text,
    note: text,
    products: count,
    zero_prices: count,
    customers: count,
    updated_at: date,
    out_of_date: count,
    above_retail: count,
    not_on_website: count,
  })
  .transform((list) => ({
    kind: (list.kind === 'customer' ? 'customer' : 'list') as PriceKind,
    code: list.code,
    name: list.name,
    isActive: list.is_active,
    source: list.source,
    note: list.note,
    products: list.products,
    zeroPrices: list.zero_prices,
    customers: list.customers,
    updatedAt: list.updated_at,
    outOfDate: list.out_of_date,
    aboveRetail: list.above_retail,
    notOnWebsite: list.not_on_website,
  }))
export type PriceList = z.infer<typeof listSchema>

const priceSchema = z
  .object({
    sku: text,
    product_id: text,
    variant_id: text,
    title: text,
    variant_title: text,
    method: text,
    value: amount,
    rule: text,
    price: amount,
    min_qty: amount,
    retail: amount,
    sage_retail: amount,
    cost: amount,
    margin_pct: amount,
    worked_out: flag,
    out_of_date: flag,
    zero: flag,
    above_retail: flag,
    source: text,
    updated_at: date,
  })
  .transform((row) => ({
    sku: row.sku,
    productId: row.product_id,
    variantId: row.variant_id,
    title: row.title,
    variantTitle: row.variant_title,
    method: row.method,
    value: row.value,
    rule: row.rule,
    price: row.price,
    minQty: row.min_qty ?? 1,
    retail: row.retail,
    sageRetail: row.sage_retail,
    cost: row.cost,
    marginPct: row.margin_pct,
    workedOut: row.worked_out,
    outOfDate: row.out_of_date,
    zero: row.zero,
    aboveRetail: row.above_retail,
    source: row.source,
    updatedAt: row.updated_at,
  }))
export type PriceRow = z.infer<typeof priceSchema>

const shopSchema = z.object({
  key: text,
  name: text,
  domain: text,
  currency: text,
})

const paging = {
  total: count,
  page: count,
  page_size: count,
}

function fail(what: string, error: z.ZodError): never {
  throw new ApiError(
    `The ${what} answer was not in the expected form${schemaDetail(error.issues[0])}.`,
  )
}

const listsAnswer = z.object({
  message: text,
  items: z.array(listSchema).nullish(),
  ...paging,
})

export interface PriceListsResponse {
  message: string
  items: PriceList[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export function readPriceLists(data: unknown): PriceListsResponse {
  const parsed = listsAnswer.safeParse(data)
  if (!parsed.success) return fail('price lists', parsed.error)
  const { items, total, page, page_size } = parsed.data
  const pageSize = page_size || items?.length || 1
  return {
    message: parsed.data.message,
    items: items ?? [],
    total: total || items?.length || 0,
    page: page || 1,
    pageSize,
    totalPages: Math.max(1, Math.ceil((total || items?.length || 0) / pageSize)),
  }
}

const oneListAnswer = z.object({ message: text, list: listSchema })
export interface PriceListResponse {
  message: string
  list: PriceList
}

/** `GET /lists/{code}`, `POST /lists`, `PATCH|PUT /lists/{code}` and `DELETE …/prices` all answer `{ message, list }`. */
export function readPriceList(data: unknown): PriceListResponse {
  const parsed = oneListAnswer.safeParse(data)
  if (!parsed.success) return fail('price list', parsed.error)
  return parsed.data
}

const pricesAnswer = z.object({
  message: text,
  list: listSchema.nullish(),
  shop: shopSchema.nullish(),
  items: z.array(priceSchema).nullish(),
  costs_hidden: flag,
  ...paging,
})

export interface PricesResponse {
  message: string
  list: PriceList | null
  shop: z.infer<typeof shopSchema> | null
  items: PriceRow[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  /** The viewer may not see costs: no cost or margin is shown. */
  costsHidden: boolean
}

export function readPrices(data: unknown): PricesResponse {
  const parsed = pricesAnswer.safeParse(data)
  if (!parsed.success) return fail('prices', parsed.error)
  const { items, total, page, page_size } = parsed.data
  const pageSize = page_size || items?.length || 1
  return {
    message: parsed.data.message,
    list: parsed.data.list ?? null,
    shop: parsed.data.shop ?? null,
    items: items ?? [],
    total: total || items?.length || 0,
    page: page || 1,
    pageSize,
    totalPages: Math.max(1, Math.ceil((total || items?.length || 0) / pageSize)),
    costsHidden: parsed.data.costs_hidden,
  }
}

const skus = z.array(z.string()).nullish()
const writeAnswer = z.object({
  message: text,
  result: z.object({ added: skus, changed: skus, unchanged: skus }).nullish(),
})

export interface PriceWriteResponse {
  message: string
  added: string[]
  changed: string[]
  unchanged: string[]
}

/** `PUT /lists/{code}/prices` → `{ message, result: { added, changed, unchanged, items } }`. */
export function readPriceWrite(data: unknown): PriceWriteResponse {
  const parsed = writeAnswer.safeParse(data)
  if (!parsed.success) return fail('prices saved', parsed.error)
  const result = parsed.data.result
  return {
    message: parsed.data.message,
    added: result?.added ?? [],
    changed: result?.changed ?? [],
    unchanged: result?.unchanged ?? [],
  }
}

/* ── Recalculate ─────────────────────────────────────────────────────────── */

const changeSchema = z
  .object({
    sku: text,
    min_qty: amount,
    rule: text,
    price_now: text,
    price_new: text,
  })
  .transform((change) => ({
    sku: change.sku,
    minQty: change.min_qty ?? 1,
    rule: change.rule,
    priceNow: change.price_now,
    priceNew: change.price_new,
  }))
export type RecalcChange = z.infer<typeof changeSchema>

const recalcAnswer = z.object({
  message: text,
  result: z
    .object({
      dry_run: flag,
      count: count,
      changes: z.array(changeSchema).nullish(),
      skipped: z.array(z.unknown()).nullish(),
    })
    .nullish(),
})

export interface RecalcResponse {
  message: string
  /** True: nothing was saved, these are the changes that would be made. */
  dryRun: boolean
  count: number
  changes: RecalcChange[]
  skipped: string[]
}

/** `POST /lists/{code}/recalculate?dry_run=` → `{ message, result: { dry_run, count, changes[], skipped[] } }`. */
export function readRecalc(data: unknown): RecalcResponse {
  const parsed = recalcAnswer.safeParse(data)
  if (!parsed.success) return fail('recalculate', parsed.error)
  const result = parsed.data.result
  const changes = result?.changes ?? []
  return {
    message: parsed.data.message,
    dryRun: result?.dry_run ?? true,
    count: result?.count || changes.length,
    changes,
    skipped: (result?.skipped ?? []).map((entry) =>
      typeof entry === 'string' ? entry : JSON.stringify(entry),
    ),
  }
}

/* ── Customers on a list ─────────────────────────────────────────────────── */

const customerSchema = z
  .object({
    id: text,
    shopify_id: text,
    name: text,
    email: text,
    company: text,
    account_ref: text,
    wholesale: flag,
    sync_status: text,
  })
  .transform((customer) => ({
    id: customer.id,
    shopifyId: customer.shopify_id,
    name: customer.name,
    email: customer.email,
    company: customer.company,
    accountRef: customer.account_ref,
    wholesale: customer.wholesale,
    syncStatus: customer.sync_status,
  }))
export type PriceCustomer = z.infer<typeof customerSchema>

const customersAnswer = z.object({
  message: text,
  items: z.array(customerSchema).nullish(),
  ...paging,
})

export interface PriceCustomersResponse {
  message: string
  items: PriceCustomer[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export function readPriceCustomers(data: unknown): PriceCustomersResponse {
  const parsed = customersAnswer.safeParse(data)
  if (!parsed.success) return fail('price list customers', parsed.error)
  const { items, total, page, page_size } = parsed.data
  const pageSize = page_size || items?.length || 1
  return {
    message: parsed.data.message,
    items: items ?? [],
    total: total || items?.length || 0,
    page: page || 1,
    pageSize,
    totalPages: Math.max(1, Math.ceil((total || items?.length || 0) / pageSize)),
  }
}

const idList = z.array(z.string()).nullish()
const customersWriteAnswer = z.object({
  message: text,
  result: z
    .object({
      added: idList,
      removed: idList,
      unchanged: idList,
      not_wholesale: count,
      queued: count,
    })
    .nullish(),
})

export interface PriceCustomersWriteResponse {
  message: string
  added: number
  removed: number
  unchanged: number
  /** Customers who are not wholesale accounts, so the list cannot apply to them. */
  notWholesale: number
  /** Customers whose change is being sent to Shopify. */
  queued: number
}

export function readPriceCustomersWrite(data: unknown): PriceCustomersWriteResponse {
  const parsed = customersWriteAnswer.safeParse(data)
  if (!parsed.success) return fail('customers updated', parsed.error)
  const result = parsed.data.result
  return {
    message: parsed.data.message,
    added: result?.added?.length ?? 0,
    removed: result?.removed?.length ?? 0,
    unchanged: result?.unchanged?.length ?? 0,
    notWholesale: result?.not_wholesale ?? 0,
    queued: result?.queued ?? 0,
  }
}

/* ── History (the Activity tab) ──────────────────────────────────────────── */

const historySchema = z
  .object({
    at: date,
    by: text,
    action: text,
    summary: text,
    details: z.unknown(),
  })
  .transform((line) => ({
    at: line.at,
    by: line.by,
    action: line.action,
    summary: line.summary,
    details:
      line.details && typeof line.details === 'object' && !Array.isArray(line.details)
        ? (line.details as Record<string, unknown>)
        : ({} as Record<string, unknown>),
  }))
export type PriceHistoryLine = z.infer<typeof historySchema>

const historyAnswer = z.object({
  message: text,
  items: z.array(historySchema).nullish(),
  ...paging,
})

export interface PriceHistoryResponse {
  message: string
  items: PriceHistoryLine[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export function readPriceHistory(data: unknown): PriceHistoryResponse {
  const parsed = historyAnswer.safeParse(data)
  if (!parsed.success) return fail('price list history', parsed.error)
  const { items, total, page, page_size } = parsed.data
  const pageSize = page_size || items?.length || 1
  return {
    message: parsed.data.message,
    items: items ?? [],
    total: total || items?.length || 0,
    page: page || 1,
    pageSize,
    totalPages: Math.max(1, Math.ceil((total || items?.length || 0) / pageSize)),
  }
}
