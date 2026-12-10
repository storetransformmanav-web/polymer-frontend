import type { OrderSort } from '../../../lib/api/endpoints.ts'
import type { ColumnConfig as BaseColumnConfig } from '../../../lib/columnConfig.ts'

/**
 * The orders table's columns. **Order** (the number, always first) and **Actions** (always last)
 * are fixed; every other column is here, can be shown or hidden and put in any order from the
 * Columns menu (`components/ui/ColumnsMenu.tsx`). Only what the list answer (`GET /orders`)
 * carries is a column (the store admin's Fulfill by has no field in it, so it is not offered).
 */
export const ORDER_COLUMN_IDS = [
  'created',
  'created_by',
  'customer',
  'email',
  'payment_status',
  'fulfillment_status',
  'items',
  'total',
  'order_status',
  'store',
  'channel',
  'payment_method',
  'tags',
  'products',
  'return_status',
  'delivery_status',
  'delivery_method',
  'destination',
  'po_number',
  'label_status',
  'phone',
  'subtotal',
  'discounts',
  'shipping',
  'tax',
  'refunded',
  'net_payment',
  'updated',
  'last_updated',
  'last_updated_by',
  'closed',
  'cancelled',
] as const

export type OrderColumnId = (typeof ORDER_COLUMN_IDS)[number]

export type OrderColumnConfig = BaseColumnConfig<OrderColumnId>

export interface OrderColumnDef {
  id: OrderColumnId
  label: string
  /** Width in rem (the table is fixed-layout, so every column has one). */
  width: number
  align: 'left' | 'center' | 'right'
  /** The API sort this column's header applies, when it has one. */
  sort?: OrderSort
}

const column = (
  id: OrderColumnId,
  label: string,
  width: number,
  align: OrderColumnDef['align'] = 'left',
  sort?: OrderSort,
): [OrderColumnId, OrderColumnDef] => [id, { id, label, width, align, sort }]

export const ORDER_COLUMNS: Record<OrderColumnId, OrderColumnDef> = Object.fromEntries([
  column('created', 'Created date', 11, 'left', 'created_at'),
  // Who created the order (a name, or the app that placed it) — hidden to begin with.
  column('created_by', 'Created by', 13),
  column('customer', 'Customer name', 10, 'left', 'customer'),
  column('email', 'Email', 12),
  // The pills are 9.5rem wide and each cell has 1.5rem of side padding, so these need 11rem or the pill's right edge is clipped.
  column('payment_status', 'Payment status', 11, 'center'),
  column('fulfillment_status', 'Fulfillment status', 11, 'center'),
  column('items', 'Items', 5, 'right'),
  column('total', 'Total price', 7, 'right', 'total'),
  column('order_status', 'Order status', 11, 'center'),
  column('store', 'Store', 11),
  column('channel', 'Channel', 11),
  column('payment_method', 'Payment method', 11),
  column('tags', 'Tags', 12),
  column('products', 'Products', 16),
  column('return_status', 'Return status', 9, 'center'),
  column('delivery_status', 'Delivery status', 9, 'center'),
  column('delivery_method', 'Delivery method', 10),
  column('destination', 'Destination', 12),
  column('po_number', 'PO number', 9),
  column('label_status', 'Label status', 9, 'center'),
  column('phone', 'Customer phone', 10),
  column('subtotal', 'Subtotal', 7, 'right'),
  column('discounts', 'Discounts', 7, 'right'),
  column('shipping', 'Shipping', 7, 'right'),
  column('tax', 'Tax', 6, 'right'),
  column('refunded', 'Refunded', 7, 'right'),
  column('net_payment', 'Net payment', 8, 'right'),
  column('updated', 'Updated date', 11, 'left', 'updated_at'),
  // The latest change as the list answer carries it: when, and who or which app made it.
  column('last_updated', 'Updated at', 11),
  column('last_updated_by', 'Updated by', 13),
  column('closed', 'Closed date', 11),
  column('cancelled', 'Cancelled date', 11),
]) as Record<OrderColumnId, OrderColumnDef>

/** Shown to begin with, in this order: Order, then these, then Actions. */
export const DEFAULT_VISIBLE_ORDER_COLUMNS: OrderColumnId[] = [
  'created',
  'customer',
  'email',
  'channel',
  'order_status',
  'payment_status',
  'fulfillment_status',
  'items',
  'total',
  'last_updated',
  'last_updated_by',
]

/** Width of the fixed columns, in rem: Order and Actions. */
export const ORDER_NUMBER_COLUMN_REM = 6
export const ORDER_ACTIONS_COLUMN_REM = 5

/** The columns to draw, in order. */
export function shownOrderColumns(config: OrderColumnConfig): OrderColumnDef[] {
  return config.order
    .filter((id) => config.visible.includes(id))
    .map((id) => ORDER_COLUMNS[id])
}

/** The table's least width in rem: Order, the shown columns and Actions. */
export function orderTableMinWidthRem(columns: OrderColumnDef[]): number {
  return (
    ORDER_NUMBER_COLUMN_REM +
    ORDER_ACTIONS_COLUMN_REM +
    columns.reduce((total, shown) => total + shown.width, 0)
  )
}
