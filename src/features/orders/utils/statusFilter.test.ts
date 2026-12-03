import { describe, expect, it } from 'vitest'
import {
  ORDER_FINANCIAL_STATUSES,
  type OrderListItem,
} from '../../../lib/api/endpoints.ts'
import { describeStatusFilters, matchesStatusFilters } from './statusFilter.ts'

const row = (financial_status: string | null) => ({ financial_status }) as OrderListItem

const kept = (financial: (typeof ORDER_FINANCIAL_STATUSES)[number]) =>
  ORDER_FINANCIAL_STATUSES.filter((status) =>
    matchesStatusFilters(row(status), { orderStatus: '', financial, fulfillment: '' }),
  )

describe('payment status guard', () => {
  it('keeps every not-paid row under Unpaid and Due', () => {
    const unpaid = ['AUTHORIZED', 'EXPIRED', 'PARTIALLY_PAID', 'PENDING', 'UNPAID']
    expect(kept('UNPAID')).toEqual(unpaid)
    expect(kept('DUE')).toEqual(['AUTHORIZED', 'DUE', ...unpaid.slice(1)])
  })

  it('keeps only the chosen status otherwise', () => {
    expect(kept('PAID')).toEqual(['PAID'])
    expect(kept('PENDING')).toEqual(['PENDING'])
    expect(kept('REFUNDED')).toEqual(['REFUNDED'])
    expect(kept('VOIDED')).toEqual(['VOIDED'])
  })

  it('takes either of two statuses sent together', () => {
    const filters = {
      orderStatus: '',
      financial: 'REFUNDED,PARTIALLY_REFUNDED',
      fulfillment: '',
    } as const
    expect(matchesStatusFilters(row('PARTIALLY_REFUNDED'), filters)).toBe(true)
    expect(matchesStatusFilters(row('PAID'), filters)).toBe(false)
    expect(describeStatusFilters(filters)).toBe(
      'Payment status: Refunded or Partially refunded',
    )
  })
})
