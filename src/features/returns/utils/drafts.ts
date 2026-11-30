import type {
  Disposition,
  RefundBody,
  RefundTarget,
  ReturnCreateBody,
  ReturnLabelBody,
  ReturnLine,
  ReturnLineAction,
  Returnable,
  ReturnProcessBody,
  ShippingRefund,
} from '../../../lib/api/returns.ts'
import { unprocessedUnits, unrestockedUnits } from './format.ts'

/**
 * The forms of the returns screens, as pure data: what was chosen, what is wrong with it, and the
 * smallest request body that says it. **No amount is ever worked out here** — Shopify calculates.
 */

export type MoneyText =
  { value: number | null; problem: null } | { value: null; problem: string }

/** A money box: empty is "nothing typed"; else pounds with at most two decimals, 0 or more. */
export function readMoney(input: string): MoneyText {
  const trimmed = input.trim()
  if (trimmed === '') return { value: null, problem: null }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { value: null, problem: 'Enter an amount like 4.80.' }
  }
  return { value: Number(trimmed), problem: null }
}

// --- Create a return ----------------------------------------------------------------

export interface CreateLineDraft {
  quantity: number
  reason: string
  note: string
}

export interface CreateReturnDraft {
  /** By `String(fulfillmentLineItemId)`. */
  lines: Record<string, CreateLineDraft>
  shippingFee: string
  restockingPercent: string
  notify: boolean
}

export const EMPTY_LINE: CreateLineDraft = { quantity: 0, reason: '', note: '' }

export const emptyReturnDraft = (): CreateReturnDraft => ({
  lines: {},
  shippingFee: '',
  restockingPercent: '',
  notify: true,
})

export function returnProblems(
  draft: CreateReturnDraft,
  returnable: Returnable,
): { fee: string | null; percent: string | null; reasons: string[]; units: number } {
  const fee = readMoney(draft.shippingFee)
  const percentText = draft.restockingPercent.trim()
  const percentOk =
    percentText === '' ||
    (/^\d+(\.\d+)?$/.test(percentText) && Number(percentText) <= 100)
  let units = 0
  /** The chosen lines that still need a reason (only when Shopify gave reasons to pick). */
  const reasons: string[] = []
  for (const item of returnable.items) {
    const key = String(item.fulfillmentLineItemId)
    const line = draft.lines[key]
    if (!line || line.quantity <= 0) continue
    units += line.quantity
    if (returnable.reasons.length > 0 && !line.reason) reasons.push(key)
  }
  return {
    fee: fee.problem,
    percent: percentOk ? null : 'Enter a percentage from 0 to 100.',
    reasons,
    units,
  }
}

/** The body of the calculation and of the create; null while nothing valid is chosen. */
export function buildReturnBody(
  draft: CreateReturnDraft,
  returnable: Returnable,
): ReturnCreateBody | null {
  const problems = returnProblems(draft, returnable)
  if (problems.units === 0 || problems.fee || problems.percent) return null
  const percent = Number(draft.restockingPercent.trim() || '0')
  return {
    lines: returnable.items.flatMap((item) => {
      const line = draft.lines[String(item.fulfillmentLineItemId)]
      if (!line || line.quantity <= 0) return []
      return [
        {
          fulfillment_line_item_id: item.fulfillmentLineItemId,
          quantity: Math.min(line.quantity, item.quantityReturnable),
          ...(line.reason ? { reason: line.reason } : {}),
          ...(line.note.trim() ? { note: line.note.trim() } : {}),
          restocking_fee_percent: percent,
        },
      ]
    }),
    return_shipping_fee: readMoney(draft.shippingFee).value ?? 0,
  }
}

// --- Restock, and restock-and-refund ------------------------------------------------

export interface DisposeDraft {
  quantity: number
  disposition: Disposition
  /** '' = the main warehouse (nothing is sent). */
  locationId: string
}

export type DisposeDrafts = Record<string, DisposeDraft>

/** Every line with units left: all of them, restocked, to the main warehouse. */
export function disposeDefaults(
  lines: ReturnLine[],
  mode: 'restock' | 'process',
): DisposeDrafts {
  const left = mode === 'restock' ? unrestockedUnits : unprocessedUnits
  return Object.fromEntries(
    lines
      .filter((line) => left(line) > 0)
      .map((line) => [
        line.id,
        {
          quantity: left(line),
          disposition: 'restocked' as Disposition,
          locationId: '',
        },
      ]),
  )
}

export function disposeActions(drafts: DisposeDrafts): ReturnLineAction[] {
  return Object.entries(drafts)
    .filter(([, draft]) => draft.quantity > 0)
    .map(([lineId, draft]) => ({
      line_id: lineId,
      quantity: draft.quantity,
      disposition: draft.disposition,
      ...(draft.locationId ? { location_id: toId(draft.locationId) } : {}),
    }))
}

/** A Shopify location id is a number; anything else is sent as it is. */
const toId = (value: string): number | string =>
  /^\d{1,15}$/.test(value) ? Number(value) : value

export type DeliveryChoice = 'none' | 'full' | 'amount'

export function shippingRefund(
  choice: DeliveryChoice,
  amount: string,
): ShippingRefund | null {
  if (choice !== 'amount') return { full: choice === 'full', amount: null }
  const money = readMoney(amount)
  return money.value !== null && money.value > 0
    ? { full: false, amount: money.value }
    : null
}

export interface ProcessDraft {
  lines: DisposeDrafts
  delivery: DeliveryChoice
  deliveryAmount: string
  refundTo: RefundTarget
  /** '' = Shopify's figure. */
  amount: string
  note: string
  notify: boolean
}

export const processDefaults = (lines: ReturnLine[]): ProcessDraft => ({
  lines: disposeDefaults(lines, 'process'),
  delivery: 'none',
  deliveryAmount: '',
  refundTo: 'original_payment',
  amount: '',
  note: '',
  notify: true,
})

/** Were the lines left as the page opened them? Then `lines: null` = "everything still to process". */
function untouched(drafts: DisposeDrafts, lines: ReturnLine[]): boolean {
  const defaults = disposeDefaults(lines, 'process')
  return Object.entries(defaults).every(([id, standard]) => {
    const draft = drafts[id]
    return (
      draft !== undefined &&
      draft.quantity === standard.quantity &&
      draft.disposition === standard.disposition &&
      draft.locationId === ''
    )
  })
}

/** The figures-only body (`…/process/calculate`); null while the choices are not usable. */
export function buildProcessCalculation(
  draft: ProcessDraft,
  lines: ReturnLine[],
): ReturnProcessBody | null {
  const delivery = shippingRefund(draft.delivery, draft.deliveryAmount)
  if (!delivery) return null
  const all = untouched(draft.lines, lines)
  const chosen = disposeActions(draft.lines)
  if (!all && chosen.length === 0) return null
  return {
    lines: all ? null : chosen,
    refund_shipping: delivery,
    refund_to: draft.refundTo,
  }
}

/** What is wrong with a lower amount typed over Shopify's; null when it is fine (or empty). */
export function overrideProblem(input: string, suggested: number | null): string | null {
  const money = readMoney(input)
  if (money.problem) return money.problem
  if (money.value === null) return null
  if (money.value <= 0) return 'The amount must be more than 0.'
  if (suggested !== null && money.value > suggested) {
    return 'The amount can’t be higher than Shopify’s figure.'
  }
  return null
}

export function buildProcessBody(
  draft: ProcessDraft,
  lines: ReturnLine[],
): ReturnProcessBody | null {
  const body = buildProcessCalculation(draft, lines)
  if (!body || readMoney(draft.amount).problem) return null
  return {
    ...body,
    amount: readMoney(draft.amount).value,
    ...(draft.note.trim() ? { note: draft.note.trim() } : {}),
    notify_customer: draft.notify,
  }
}

// --- Refund without a return ----------------------------------------------------------

export interface RefundLineDraft {
  quantity: number
  restock: boolean
}

export interface RefundDraft {
  lines: Record<string, RefundLineDraft>
  /** "Refund everything". */
  full: boolean
  delivery: DeliveryChoice
  deliveryAmount: string
  /** A goodwill amount, or a lower total. */
  amount: string
  refundTo: RefundTarget
  note: string
  notify: boolean
}

export const emptyRefundDraft = (): RefundDraft => ({
  lines: {},
  full: false,
  delivery: 'none',
  deliveryAmount: '',
  amount: '',
  refundTo: 'original_payment',
  note: '',
  notify: true,
})

const refundLines = (draft: RefundDraft) =>
  Object.entries(draft.lines)
    .filter(([, line]) => line.quantity > 0)
    .map(([id, line]) => ({
      line_item_id: id,
      quantity: line.quantity,
      restock: line.restock,
    }))

/**
 * The figures-only body (`…/refunds/calculate`); null when there is nothing for Shopify to work
 * out (nothing chosen — a goodwill refund is only an amount).
 */
export function buildRefundCalculation(draft: RefundDraft): RefundBody | null {
  const delivery = shippingRefund(draft.delivery, draft.deliveryAmount)
  if (!delivery) return null
  if (draft.full) return { full_refund: true }
  const lines = refundLines(draft)
  if (lines.length === 0 && draft.delivery === 'none') return null
  return {
    ...(lines.length > 0 ? { lines } : {}),
    shipping: delivery,
    full_refund: false,
  }
}

export function buildRefundBody(draft: RefundDraft): RefundBody | null {
  const amount = readMoney(draft.amount)
  if (amount.problem) return null
  if (draft.amount.trim() !== '' && !amount.value) return null
  if (!shippingRefund(draft.delivery, draft.deliveryAmount)) return null
  const chosen = buildRefundCalculation(draft)
  if (!chosen && amount.value === null) return null
  return {
    ...(chosen ?? {}),
    ...(amount.value !== null ? { amount: amount.value } : {}),
    refund_to: draft.refundTo,
    ...(draft.note.trim() ? { note: draft.note.trim() } : {}),
    notify_customer: draft.notify,
  }
}

// --- Return label ---------------------------------------------------------------------

export interface LabelDraft {
  labelUrl: string
  trackingNumber: string
  trackingUrl: string
  notify: boolean
}

function isHttps(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

export function labelProblem(draft: LabelDraft): string | null {
  const label = draft.labelUrl.trim()
  const tracking = draft.trackingUrl.trim()
  if (!label && !draft.trackingNumber.trim()) {
    return 'Add a label link or a tracking number.'
  }
  if (label && !isHttps(label)) return 'The label link must start with https://'
  if (tracking && !isHttps(tracking)) return 'The tracking link must start with https://'
  return null
}

export function buildLabelBody(draft: LabelDraft): ReturnLabelBody {
  return {
    ...(draft.labelUrl.trim() ? { label_url: draft.labelUrl.trim() } : {}),
    ...(draft.trackingNumber.trim()
      ? { tracking_number: draft.trackingNumber.trim() }
      : {}),
    ...(draft.trackingUrl.trim() ? { tracking_url: draft.trackingUrl.trim() } : {}),
    notify_customer: draft.notify,
  }
}
