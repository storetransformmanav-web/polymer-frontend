/**
 * `GET /products/sales/overview` — the product sales dashboard behind the Analytics page: totals
 * compared with the period straight before, the stock-level split, the best / lowest / unsold
 * products and the trend. The request function is `api.products.salesOverview` in `endpoints.ts`.
 *
 * Money arrives as text ("181077.89") and becomes a number here.
 */
import { z } from 'zod'

const amount = z.coerce.number()
const optionalNumber = z.number().nullish()
const optionalText = z.string().nullish()

const productSchema = z.object({
  id: z.string(),
  title: z.string(),
  handle: optionalText,
  status: optionalText,
  image_url: optionalText,
  total_inventory: optionalNumber,
  last_sold_on: optionalText,
})

/** An active product that sold nothing in the period: its figures are always 0. */
const unsoldProductSchema = productSchema.extend({
  units_sold: optionalNumber,
  orders: optionalNumber,
  revenue: amount.nullish(),
  created_at: optionalText,
  /** Added during the period, so it may simply not have sold yet. */
  is_new: z.boolean().nullish(),
})

/** A product of the best or lowest list: it sold something in the period. */
const soldProductSchema = productSchema.extend({
  units_sold: z.number(),
  revenue: amount,
  orders: z.number(),
  share_percent: optionalNumber,
  rank: optionalNumber,
  level: optionalText,
  /** The backend's own words for the level ("Top seller", "Low seller"). */
  label: optionalText,
})

/** A product of the out-of-stock list: active, no stock left, best sellers of the period first. */
const outOfStockProductSchema = productSchema.extend({
  units_sold: optionalNumber,
  revenue: amount.nullish(),
  orders: optionalNumber,
  share_percent: optionalNumber,
  rank: optionalNumber,
  level: optionalText,
  label: optionalText,
})

/** A list's own title, count and explanation, in the order the backend wants them shown. */
const sectionSchema = z.object({
  key: z.string(),
  title: optionalText,
  count: optionalNumber,
  info: optionalText,
})

const trendPointSchema = z.object({
  period_start: z.string(),
  units_sold: z.number(),
  revenue: amount,
  orders: z.number(),
})

const overviewSchema = z.object({
  period: z.object({
    date_from: z.string(),
    date_to: z.string(),
    days: optionalNumber,
    previous_from: optionalText,
    previous_to: optionalText,
    /** The moment the previous period is compared up to (ISO), for "compared with … until 11:09". */
    previous_until: optionalText,
    group_by: optionalText,
  }),
  currency: z.string().nullish(),
  totals: z.object({
    units_sold: z.number(),
    revenue: amount,
    orders: z.number(),
    average_order_value: amount.nullish(),
    products_sold: optionalNumber,
    sale_orders: optionalNumber,
    refunded_orders: optionalNumber,
    units_change_percent: optionalNumber,
    revenue_change_percent: optionalNumber,
    orders_change_percent: optionalNumber,
  }),
  levels: z.object({
    top: z.number(),
    good: z.number(),
    low: z.number(),
    none: z.number(),
    none_active: optionalNumber,
    out_of_stock: optionalNumber,
    out_of_stock_sold: optionalNumber,
  }),
  top_products: z.array(soldProductSchema),
  low_products: z.array(soldProductSchema),
  unsold_products: z.array(unsoldProductSchema),
  /** Not in older answers, so it may be missing. */
  out_of_stock_products: z.array(outOfStockProductSchema).default([]),
  sections: z.array(sectionSchema).default([]),
  /** The orders the figures count: the order list's own dates and cancelled filter. */
  orders_filter: z
    .object({ from: optionalText, to: optionalText, cancelled: z.boolean().nullish() })
    .nullish(),
  trend: z.array(trendPointSchema),
})

const responseSchema = z.object({
  message: z.string().nullish(),
  overview: overviewSchema,
})

export type SalesOverview = z.infer<typeof overviewSchema>
export type SalesTrendPoint = z.infer<typeof trendPointSchema>
export type SoldProduct = z.infer<typeof soldProductSchema>
export type SalesProduct = z.infer<typeof productSchema>
export type UnsoldProduct = z.infer<typeof unsoldProductSchema>
export type OutOfStockProduct = z.infer<typeof outOfStockProductSchema>
export type SalesSection = z.infer<typeof sectionSchema>

export interface SalesOverviewParams {
  /** Chart points: day / week / month; `auto` lets the backend choose. */
  group_by: 'auto' | 'day' | 'week' | 'month'
  /** How many products in each list (1–2000). */
  top: number
  /** First and last day of a fixed period; left out, the backend uses its own default period. */
  date_from?: string
  date_to?: string
  /** One store's key or domain; left out for every store. */
  shop?: string
}

/** `GET /products/sales/export`: the dashboard's own store and period. */
export type SalesExportParams = Pick<
  SalesOverviewParams,
  'shop' | 'date_from' | 'date_to'
>

export function readSalesOverview(data: unknown): SalesOverview {
  return responseSchema.parse(data).overview
}
