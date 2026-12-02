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

/**
 * A product of the out-of-stock list: active, no stock left, best sellers first. It carries what it
 * sold in the period and — so a product that sold out (and so stopped selling) still shows its
 * demand — what it sold in the last `recent_days` days.
 */
const outOfStockProductSchema = productSchema.extend({
  units_sold: optionalNumber,
  revenue: amount.nullish(),
  orders: optionalNumber,
  share_percent: optionalNumber,
  rank: optionalNumber,
  level: optionalText,
  label: optionalText,
  recent_units_sold: optionalNumber,
  recent_revenue: amount.nullish(),
  recent_days: optionalNumber,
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
    group_by: optionalText,
  }),
  currency: z.string().nullish(),
  totals: z.object({
    units_sold: z.number(),
    revenue: amount,
    orders: z.number(),
    average_order_value: amount.nullish(),
    products_sold: optionalNumber,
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
  unsold_products: z.array(productSchema),
  /** Not in older answers, so it may be missing. */
  out_of_stock_products: z.array(outOfStockProductSchema).default([]),
  sections: z.array(sectionSchema).default([]),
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
export type OutOfStockProduct = z.infer<typeof outOfStockProductSchema>
export type SalesSection = z.infer<typeof sectionSchema>

export interface SalesOverviewParams {
  /** Chart points: day / week / month; `auto` lets the backend choose. */
  group_by: 'auto' | 'day' | 'week' | 'month'
  /** How many products in each list (1–50). */
  top: number
  /** First and last day of a fixed period; left out, the backend uses its own default period. */
  date_from?: string
  date_to?: string
  /** One store's key or domain; left out for every store. */
  shop?: string
}

export function readSalesOverview(data: unknown): SalesOverview {
  return responseSchema.parse(data).overview
}
