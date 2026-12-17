/**
 * `GET /products/{id}/sales` — one product's sales for a period: totals compared with the period
 * before, its rank, the trend, sales per variant and the top customers. Money arrives as text and
 * becomes a number here. The names inside `variants` and `top_customers` are not documented, so a
 * few likely ones are read and anything missing shows as a dash.
 */
import { z } from 'zod'

type Raw = Record<string, unknown>

const isRaw = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const pick = (row: Raw, ...keys: string[]) =>
  keys.map((key) => row[key]).find((value) => value !== null && value !== undefined)
const words = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''

/** A number sent as a number, as text, or inside an object (`{ amount }`); else null. */
function numberOf(value: unknown): number | null {
  if (isRaw(value)) {
    return numberOf(pick(value, 'amount', 'value', 'total', 'profit', 'gross_profit'))
  }
  if (typeof value !== 'number' && typeof value !== 'string') return null
  const number = Number(value)
  return value !== '' && Number.isFinite(number) ? number : null
}

/** The margin written inside a profit object, when it is sent that way. */
const marginIn = (profit: unknown) =>
  isRaw(profit) ? numberOf(pick(profit, 'margin_percent', 'margin')) : null

/*
 * One field in an unexpected form must not blank the whole tab, so each is read on its own:
 * what can't be read shows as a dash (or 0 for a count).
 */
const figure = z.unknown().optional().transform(numberOf)
const count = z
  .unknown()
  .optional()
  .transform((value) => numberOf(value) ?? 0)
const text = z
  .unknown()
  .optional()
  .transform((value) => words(value) || null)

const variantSchema = z.record(z.string(), z.unknown()).transform((row) => ({
  id: words(pick(row, 'variant_id', 'id')),
  title: words(pick(row, 'title', 'variant_title', 'name')),
  sku: words(row.sku),
  units: numberOf(pick(row, 'units_sold', 'units')),
  revenue: numberOf(row.revenue),
  orders: numberOf(row.orders),
  profit: numberOf(row.profit),
  margin: numberOf(pick(row, 'margin_percent', 'margin')) ?? marginIn(row.profit),
}))

const customerSchema = z.record(z.string(), z.unknown()).transform((row) => ({
  id: words(pick(row, 'customer_id', 'id')),
  name:
    words(pick(row, 'name', 'full_name', 'customer_name')) ||
    [words(row.first_name), words(row.last_name)].filter(Boolean).join(' '),
  email: words(row.email),
  orders: numberOf(row.orders),
  units: numberOf(pick(row, 'units_sold', 'units')),
  revenue: numberOf(pick(row, 'revenue', 'total_spent')),
}))

/** A list whose unreadable rows are left out; anything that is no list is empty. */
const rows = <Row extends z.ZodType>(row: Row) =>
  z
    .unknown()
    .optional()
    .transform((value): z.output<Row>[] =>
      (Array.isArray(value) ? value : []).flatMap((item) => {
        const parsed = row.safeParse(item)
        return parsed.success ? [parsed.data] : []
      }),
    )

const pointSchema = z.object({
  period_start: z.string(),
  units_sold: count,
  revenue: count,
  orders: count,
  profit: figure,
})

/** The margin may be its own field or written inside a profit object. */
const withMargin = (value: unknown) =>
  isRaw(value)
    ? {
        ...value,
        margin_percent:
          numberOf(pick(value, 'margin_percent', 'margin')) ?? marginIn(value.profit),
      }
    : value

export const productSalesSchema = z.preprocess(
  withMargin,
  z.object({
    product_id: z.string(),
    currency: text,
    period: z.object({
      date_from: z.string(),
      date_to: z.string(),
      previous_from: text,
      previous_to: text,
      group_by: text,
    }),
    units_sold: count,
    revenue: count,
    orders: count,
    customers: figure,
    average_price: figure,
    units_change_percent: figure,
    revenue_change_percent: figure,
    last_sold_on: text,
    rank: figure,
    ranked_products: figure,
    level: text,
    label: text,
    trend: rows(pointSchema),
    variants: rows(variantSchema),
    top_customers: rows(customerSchema),
    profit: figure,
    margin_percent: figure,
    costs_hidden: z
      .unknown()
      .optional()
      .transform((value) => value === true),
  }),
)

export const productSalesResponseSchema = z.object({ sales: productSalesSchema })

export type ProductSales = z.infer<typeof productSalesSchema>

export const PRODUCT_SALES_GROUPS = ['auto', 'day', 'week', 'month'] as const

export interface ProductSalesParams {
  date_from?: string
  date_to?: string
  group_by?: (typeof PRODUCT_SALES_GROUPS)[number]
  shop?: string
}

/*
 * `GET /products/{id}/sales/orders` — every order with the product. The answer's fields are not
 * documented, so a few likely names are read; an answer with no list at all is an error rather
 * than an empty table.
 */
const rawRow = z.record(z.string(), z.unknown())

const orderRowSchema = rawRow.transform((row) => {
  const customer = rawRow.catch({}).parse(row.customer)
  return {
    orderId: words(pick(row, 'order_id', 'id')),
    number: words(pick(row, 'order_number', 'number', 'order_name', 'name')).replace(
      /^#/,
      '',
    ),
    date: words(
      pick(row, 'ordered_at', 'order_date', 'date', 'processed_at', 'created_at'),
    ),
    customerId: words(row.customer_id ?? pick(customer, 'id', 'customer_id')),
    customer:
      words(row.customer_name) ||
      words(pick(customer, 'full_name', 'name')) ||
      words(row.customer),
    sku: words(row.sku),
    variant: words(pick(row, 'variant_title', 'variant_name', 'variant')),
    quantity: numberOf(pick(row, 'quantity', 'units', 'units_sold')),
    revenue: numberOf(pick(row, 'revenue', 'total', 'amount')),
    currency: words(row.currency),
  }
})

export const productSalesOrdersSchema = rawRow.transform((body, context) => {
  // The list may sit at the top or inside one wrapping object.
  const holder = [body, body.sales, body.result, body.data]
    .map((value) => rawRow.safeParse(value))
    .flatMap((parsed) => (parsed.success ? [parsed.data] : []))
    .find((value) => Array.isArray(value.orders ?? value.items))
  const rows = z.array(orderRowSchema).safeParse(holder?.orders ?? holder?.items)
  if (!holder || !rows.success) {
    context.addIssue({ code: 'custom', message: 'No list of orders in the answer' })
    return z.NEVER
  }
  const total =
    numberOf(pick(holder, 'total', 'total_count', 'count')) ?? rows.data.length
  const pageSize = numberOf(pick(holder, 'page_size', 'limit')) ?? 25
  return {
    orders: rows.data,
    total,
    totalPages:
      numberOf(pick(holder, 'total_pages', 'pages')) ??
      Math.max(1, Math.ceil(total / (pageSize || 25))),
    currency: words(holder.currency),
  }
})

export type ProductSalesOrders = z.infer<typeof productSalesOrdersSchema>

export interface ProductSalesOrdersParams {
  variant_id?: string
  date_from?: string
  date_to?: string
  shop?: string
  page: number
  page_size: number
}
