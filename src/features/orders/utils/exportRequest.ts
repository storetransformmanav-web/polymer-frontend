import { toOrderParams, type OrderFilters } from '../../../app/store/ordersSlice.ts'
import type { OrderExportParams, OrderListItem } from '../../../lib/api/endpoints.ts'
import { csvExportFilename } from '../../../lib/csv.ts'

/** Which orders an export covers. */
export type OrderExportScope = 'page' | 'all' | 'matching'

/** An Excel workbook made from the backend's CSV, or that CSV exactly as sent. */
export type OrderExportFormat = 'xlsx' | 'plain'

/** What the export dialog hands over. */
export interface OrdersExportRequest {
  params: OrderExportParams
  format: OrderExportFormat
  /** What was exported, for the message ("25 orders", "all orders"). */
  summary: string
}

/** The query for `GET /orders/export` for a scope. */
export function buildOrderExportParams(
  scope: OrderExportScope,
  items: readonly OrderListItem[],
  filters: OrderFilters,
): OrderExportParams {
  const everyone: OrderExportParams = {}
  if (filters.shop) everyone.shop = filters.shop

  if (scope === 'all') return everyone
  if (scope === 'page') {
    return { ...everyone, ids: items.map((order) => order.id).join(',') }
  }
  // The list's own question — search, statuses, dates… — without its paging and order: the file
  // has every match.
  const {
    sort: _sort,
    order: _order,
    page: _page,
    page_size: _size,
    ...matching
  } = toOrderParams(filters)
  return matching
}

/** `orders_export_all-stores_20261027-1240.xlsx` (or `.csv`). */
export function orderExportFilename(
  shop: string | undefined,
  format: OrderExportFormat,
  now: Date = new Date(),
): string {
  const name = csvExportFilename('orders', shop, now)
  return format === 'xlsx' ? name.replace(/\.csv$/, '.xlsx') : name
}
