import type { OrderFilters } from '../../../app/store/ordersSlice.ts'
import type { OrderListItem } from '../../../lib/api/endpoints.ts'
import { humanize } from './format.ts'

/**
 * The three status filters of the Orders list — order, payment and fulfillment status — checked
 * against what the server sent, so a row of another status is never listed under the chosen one.
 * The server does the filtering; this only catches an answer that did not.
 */
type StatusFilters = Pick<OrderFilters, 'orderStatus' | 'financial' | 'fulfillment'>

/** The payment statuses of an order that is not paid yet. */
const NOT_PAID = ['PENDING', 'AUTHORIZED', 'PARTIALLY_PAID', 'EXPIRED']

/**
 * Payment choices that stand for other statuses on a row. UNPAID is any order not paid yet; DUE is
 * one of those with payment terms set, which the row's status alone can't show.
 */
const PAYMENT_GROUPS: Record<string, string[]> = {
  UNPAID: ['UNPAID', ...NOT_PAID],
  DUE: ['DUE', 'UNPAID', ...NOT_PAID],
}

/**
 * `wanted` may name several values ("REFUNDED,PARTIALLY_REFUNDED"); `groups` says which row values
 * a choice covers. A row with no value is left in.
 */
function isOneOf(
  value: string | null | undefined,
  wanted: string,
  groups: Record<string, string[]> = {},
) {
  if (!wanted || !value) return true
  const have = value.trim().toUpperCase()
  return wanted.split(',').some((choice) => {
    const key = choice.trim().toUpperCase()
    return (groups[key] ?? [key]).includes(have)
  })
}

export const matchesStatusFilters = (order: OrderListItem, filters: StatusFilters) =>
  isOneOf(order.order_status, filters.orderStatus) &&
  isOneOf(order.financial_status, filters.financial, PAYMENT_GROUPS) &&
  isOneOf(order.fulfillment_status, filters.fulfillment)

/** The chosen statuses in words: "Order status: Open, Payment status: Pending". */
export function describeStatusFilters(filters: StatusFilters): string {
  const chosen: [string, string][] = [
    ['Order status', filters.orderStatus],
    ['Payment status', filters.financial],
    ['Fulfillment status', filters.fulfillment],
  ]
  return chosen
    .filter(([, value]) => value)
    .map(([name, value]) => `${name}: ${value.split(',').map(humanize).join(' or ')}`)
    .join(', ')
}
