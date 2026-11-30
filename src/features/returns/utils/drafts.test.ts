import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../lib/api/ApiError.ts'
import type { Returnable, ReturnLine } from '../../../lib/api/returns.ts'
import {
  buildLabelBody,
  buildProcessBody,
  buildRefundBody,
  buildRefundCalculation,
  buildReturnBody,
  emptyRefundDraft,
  emptyReturnDraft,
  labelProblem,
  overrideProblem,
  processDefaults,
} from './drafts.ts'
import { newIdempotencyKey, outcomeUnknown } from './format.ts'

const returnable: Returnable = {
  items: [
    {
      fulfillmentLineItemId: 51234567890,
      title: 'Bag',
      variantTitle: null,
      sku: null,
      imageUrl: null,
      price: 4,
      quantityReturnable: 2,
    },
  ],
  reasons: [{ value: 'changed-my-mind', label: 'Changed my mind' }],
  currency: 'GBP',
}

const line: ReturnLine = {
  id: 'line-1',
  title: 'Cup',
  variantTitle: null,
  sku: null,
  imageUrl: null,
  quantity: 3,
  restocked: 0,
  refunded: 1,
  unprocessed: 2,
  reason: null,
  note: null,
  restockingFeePercent: null,
  amount: null,
}

describe('create a return', () => {
  it('has nothing to send until an item is chosen, or while a box is wrong', () => {
    expect(buildReturnBody(emptyReturnDraft(), returnable)).toBeNull()
    const lines = { '51234567890': { quantity: 1, reason: '', note: '' } }
    expect(
      buildReturnBody({ ...emptyReturnDraft(), lines, shippingFee: 'x' }, returnable),
    ).toBeNull()
    expect(
      buildReturnBody(
        { ...emptyReturnDraft(), lines, restockingPercent: '101' },
        returnable,
      ),
    ).toBeNull()
  })

  it('builds the documented body, keeping the id as a number', () => {
    const draft = {
      ...emptyReturnDraft(),
      lines: {
        '51234567890': { quantity: 1, reason: 'changed-my-mind', note: ' Too big ' },
      },
    }
    expect(buildReturnBody(draft, returnable)).toEqual({
      lines: [
        {
          fulfillment_line_item_id: 51234567890,
          quantity: 1,
          reason: 'changed-my-mind',
          note: 'Too big',
          restocking_fee_percent: 0,
        },
      ],
      return_shipping_fee: 0,
    })
  })
})

describe('restock and refund', () => {
  it('sends lines: null while the choices are untouched ("everything still to process")', () => {
    expect(buildProcessBody(processDefaults([line]), [line])).toEqual({
      lines: null,
      refund_shipping: { full: false, amount: null },
      refund_to: 'original_payment',
      amount: null,
      notify_customer: true,
    })
  })

  it('lists the lines once something is changed', () => {
    const draft = processDefaults([line])
    draft.lines['line-1'] = {
      quantity: 1,
      disposition: 'missing',
      locationId: '77',
    }
    expect(buildProcessBody(draft, [line])?.lines).toEqual([
      { line_id: 'line-1', quantity: 1, disposition: 'missing', location_id: 77 },
    ])
  })

  it('lets the amount be lower than Shopify’s figure, never higher', () => {
    expect(overrideProblem('', 10)).toBeNull()
    expect(overrideProblem('9.99', 10)).toBeNull()
    expect(overrideProblem('10.01', 10)).toMatch(/can’t be higher/)
    expect(overrideProblem('0', 10)).toMatch(/more than 0/)
    expect(overrideProblem('1.234', 10)).toMatch(/Enter an amount/)
  })
})

describe('refund without a return', () => {
  it('a goodwill refund is just an amount (nothing to calculate)', () => {
    const draft = { ...emptyRefundDraft(), amount: '5' }
    expect(buildRefundCalculation(draft)).toBeNull()
    expect(buildRefundBody(draft)).toEqual({
      amount: 5,
      refund_to: 'original_payment',
      notify_customer: true,
    })
  })

  it('sends nothing for an empty form, a zero amount or half a delivery choice', () => {
    expect(buildRefundBody(emptyRefundDraft())).toBeNull()
    expect(buildRefundBody({ ...emptyRefundDraft(), amount: '0' })).toBeNull()
    expect(buildRefundBody({ ...emptyRefundDraft(), delivery: 'amount' })).toBeNull()
  })

  it('sends the chosen lines with their restock choice, or full_refund', () => {
    const draft = {
      ...emptyRefundDraft(),
      lines: { 'li-1': { quantity: 1, restock: true } },
    }
    expect(buildRefundCalculation(draft)).toEqual({
      lines: [{ line_item_id: 'li-1', quantity: 1, restock: true }],
      shipping: { full: false, amount: null },
      full_refund: false,
    })
    expect(buildRefundCalculation({ ...draft, full: true })).toEqual({
      full_refund: true,
    })
  })
})

describe('labels, keys and unknown outcomes', () => {
  const empty = { labelUrl: '', trackingNumber: '', trackingUrl: '', notify: true }

  it('needs a link or a tracking number, https only', () => {
    expect(labelProblem(empty)).toMatch(/label link or a tracking number/)
    expect(labelProblem({ ...empty, labelUrl: 'http://x.example/a.pdf' })).toMatch(
      /https/,
    )
    expect(labelProblem({ ...empty, labelUrl: 'javascript:alert(1)' })).toMatch(/https/)
    expect(labelProblem({ ...empty, trackingNumber: 'RM1' })).toBeNull()
    expect(buildLabelBody({ ...empty, trackingNumber: ' RM1 ' })).toEqual({
      tracking_number: 'RM1',
      notify_customer: true,
    })
  })

  it('makes a new UUID each time', () => {
    const first = newIdempotencyKey()
    expect(first).toMatch(/^[0-9a-f-]{36}$/)
    expect(newIdempotencyKey()).not.toBe(first)
  })

  it('treats no answer and server faults as "may have happened"; refusals not', () => {
    expect(outcomeUnknown(new ApiError('timeout'))).toBe(true)
    expect(outcomeUnknown(new ApiError('bad gateway', { status: 502 }))).toBe(true)
    expect(outcomeUnknown(new ApiError('refused', { status: 422 }))).toBe(false)
    expect(outcomeUnknown(new ApiError('not set up', { status: 503 }))).toBe(false)
  })
})
