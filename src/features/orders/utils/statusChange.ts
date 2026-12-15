import type { BadgeTone } from '../../../components/ui/badgeTones.ts'
import {
  ORDER_FINANCIAL_STATUSES,
  ORDER_FULFILLMENT_STATUSES,
  ORDER_STATUSES,
  type OrderListItem,
  type OrderUpdateBody,
} from '../../../lib/api/endpoints.ts'
import { financialTone, fulfillmentTone, humanize, orderStatusTone } from './format.ts'

/** The three statuses of the list that can be changed. */
export type StatusField = 'order' | 'payment' | 'fulfillment'

export const STATUS_FIELD_NAMES: Record<StatusField, string> = {
  order: 'Order status',
  payment: 'Payment status',
  fulfillment: 'Fulfillment status',
}

const ALL_STATUSES: Record<StatusField, readonly string[]> = {
  order: ORDER_STATUSES,
  payment: ORDER_FINANCIAL_STATUSES,
  fulfillment: ORDER_FULFILLMENT_STATUSES,
}

const TONE_OF: Record<StatusField, (status: string) => BadgeTone> = {
  order: orderStatusTone,
  payment: financialTone,
  fulfillment: fulfillmentTone,
}

const CURRENT_VALUE: Record<StatusField, (order: OrderListItem) => string> = {
  order: (order) => order.order_status ?? '',
  payment: (order) => order.financial_status ?? '',
  fulfillment: (order) => order.fulfillment_status ?? '',
}

/**
 * The dropdown of one status: the same statuses as the list's filter, with only the ones the
 * backend allows for this order pickable. `value` is the order's status now.
 */
export function statusChoices(order: OrderListItem, field: StatusField) {
  const allowed = new Map(
    allowedStatuses(order, field).map((value) => [value.toUpperCase(), value]),
  )
  const current = CURRENT_VALUE[field](order).toUpperCase()
  const known = ALL_STATUSES[field].map((status) => status.toUpperCase())
  // A status the filter doesn't list (the current one, or a new one of the backend's) is added.
  const names = [...new Set([...known, current, ...allowed.keys()])].filter(Boolean)
  return {
    value: current,
    options: names.map((name) => ({
      value: allowed.get(name) ?? name,
      label: humanize(name),
      tone: TONE_OF[field](field === 'order' ? name.toLowerCase() : name),
      disabled: name !== current && !allowed.has(name),
    })),
  }
}

/** The API guide's words for what each value does; a value it doesn't name is shown as words. */
const ACTIONS: Record<string, { label: string; tone: BadgeTone }> = {
  'order:archived': { label: 'Archive', tone: 'neutral' },
  'order:open': { label: 'Unarchive', tone: 'success' },
  'order:cancelled': { label: 'Cancel order', tone: 'danger' },
  'payment:paid': { label: 'Mark as paid', tone: 'success' },
  'payment:voided': { label: 'Void', tone: 'danger' },
  'fulfillment:fulfilled': { label: 'Mark as fulfilled', tone: 'success' },
  'fulfillment:on_hold': { label: 'Put on hold', tone: 'warning' },
  'fulfillment:unfulfilled': { label: 'Release hold', tone: 'neutral' },
}

export const statusAction = (field: StatusField, value: string) =>
  ACTIONS[`${field}:${value.toLowerCase()}`] ?? {
    label: humanize(value),
    tone: 'neutral' as const,
  }

/** A value of `status_options`: a word, or an object naming it. */
function optionValue(option: unknown): string {
  if (typeof option === 'string') return option.trim()
  if (option && typeof option === 'object' && 'value' in option) {
    return typeof option.value === 'string' ? option.value.trim() : ''
  }
  return ''
}

/**
 * The changes the backend allows for one status of an order, from the row's `status_options`
 * (read leniently: the keys are matched by their words). None means the status can't be changed.
 */
export function allowedStatuses(order: OrderListItem, field: StatusField): string[] {
  const options = order.status_options
  if (!options || typeof options !== 'object') return []
  const entry = Object.entries(options).find(([key]) => {
    const name = key.toLowerCase()
    if (name.includes('fulfil')) return field === 'fulfillment'
    if (name.includes('financial') || name.includes('payment')) return field === 'payment'
    return name.includes('order') && field === 'order'
  })
  if (!Array.isArray(entry?.[1])) return []
  // `payment_method` is a detail of "paid", not a status of its own.
  return entry[1].map(optionValue).filter((value) => value && value !== 'payment_method')
}

/** What the question about a change may collect. */
export interface StatusDetails {
  reason: string
  note: string
  refund: boolean
  restock: boolean
  notify: boolean
  paymentMethod: string
  trackingNumber: string
  trackingCompany: string
  trackingUrl: string
}

/**
 * The `PATCH /orders/{ref}` body of one status change: only that status and its details. The API
 * takes order statuses in lower case and payment / fulfillment statuses in capitals.
 */
export function statusChangeBody(
  field: StatusField,
  value: string,
  details: StatusDetails,
): OrderUpdateBody {
  const action = value.toLowerCase()
  if (field === 'order') {
    if (action !== 'cancelled') return { order_status: action }
    const note = details.note.trim()
    return {
      order_status: action,
      cancel: {
        reason: details.reason,
        refund: details.refund,
        restock: details.restock,
        notify_customer: details.notify,
        ...(note ? { staff_note: note } : {}),
      },
    }
  }
  const status = value.toUpperCase()
  if (field === 'payment') {
    const method = details.paymentMethod.trim()
    return {
      financial_status: status,
      ...(action === 'paid' && method ? { payment_method: method } : {}),
    }
  }
  if (action === 'on_hold') {
    return { fulfillment_status: status, hold: { reason: details.reason } }
  }
  if (action !== 'fulfilled') return { fulfillment_status: status }
  const number = details.trackingNumber.trim()
  const company = details.trackingCompany.trim()
  const url = details.trackingUrl.trim()
  return {
    fulfillment_status: status,
    ...(number || company || url
      ? {
          tracking: {
            ...(number ? { number } : {}),
            ...(company ? { company } : {}),
            ...(url ? { url } : {}),
          },
        }
      : {}),
    notify_customer: details.notify,
  }
}
