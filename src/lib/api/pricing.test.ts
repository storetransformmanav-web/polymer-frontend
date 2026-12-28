import { describe, expect, it } from 'vitest'
import {
  readPriceCustomers,
  readPriceCustomersWrite,
  readPriceHistory,
  readPriceList,
  readPriceLists,
  readPrices,
  readPriceWrite,
  readRecalc,
} from './pricing.ts'

describe('pricing readers', () => {
  it('reads the lists answer', () => {
    const answer = readPriceLists({
      message: 'Price lists fetched',
      items: [
        {
          kind: 'list',
          code: 'W1',
          name: 'Wholesale',
          is_active: true,
          source: 'sage',
          note: null,
          products: '12',
          zero_prices: 1,
          customers: 3,
          updated_at: '2026-12-01T10:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      page_size: 50,
    })
    expect(answer.items[0]).toMatchObject({
      code: 'W1',
      isActive: true,
      products: 12,
      note: '',
    })
    expect(answer.totalPages).toBe(1)
  })

  it('reads one list and the prices with costs hidden', () => {
    expect(
      readPriceList({ message: 'ok', list: { code: 'W1', name: 'x' } }).list.kind,
    ).toBe('list')
    const prices = readPrices({
      items: [{ sku: 'A1', price: '9.50', min_qty: 5, zero: false }],
      total: 1,
      costs_hidden: true,
    })
    expect(prices.items[0]).toMatchObject({ sku: 'A1', price: 9.5, minQty: 5 })
    expect(prices.costsHidden).toBe(true)
  })

  it('reads the save result', () => {
    const result = readPriceWrite({
      message: 'Prices saved',
      result: { added: ['A'], changed: ['B'], unchanged: [] },
    })
    expect(result).toEqual({
      message: 'Prices saved',
      added: ['A'],
      changed: ['B'],
      unchanged: [],
    })
  })

  it('refuses an answer of the wrong shape', () => {
    expect(() => readPriceList({ message: 'x' })).toThrow()
  })

  it('reads a recalculate preview', () => {
    const answer = readRecalc({
      message: 'Prices recalculated',
      result: {
        dry_run: true,
        count: 1,
        changes: [
          {
            sku: 'A1',
            min_qty: 1,
            rule: 'cost + 20%',
            price_now: '10.00',
            price_new: '10.40',
          },
        ],
        skipped: ['B2: no cost'],
      },
    })
    expect(answer.dryRun).toBe(true)
    expect(answer.changes[0]).toMatchObject({
      sku: 'A1',
      priceNow: '10.00',
      priceNew: '10.40',
    })
    expect(answer.skipped).toEqual(['B2: no cost'])
  })

  it('reads the customers and the change result', () => {
    const list = readPriceCustomers({
      items: [{ id: 'u1', name: 'Ann', account_ref: 'ANN01', wholesale: true }],
      total: 1,
      page: 1,
      page_size: 50,
    })
    expect(list.items[0]).toMatchObject({ accountRef: 'ANN01', wholesale: true })
    const result = readPriceCustomersWrite({
      message: 'Customers updated, sending to Shopify',
      result: {
        added: ['a'],
        removed: [],
        unchanged: ['b', 'c'],
        not_wholesale: 1,
        queued: 1,
      },
    })
    expect(result).toMatchObject({
      added: 1,
      removed: 0,
      unchanged: 2,
      notWholesale: 1,
      queued: 1,
    })
  })

  it('reads the history', () => {
    const history = readPriceHistory({
      items: [
        {
          at: '2026-12-28T07:23:07Z',
          by: 'Kai',
          action: 'price_saved',
          summary: 'x',
          details: { sku: 'A1' },
        },
      ],
      total: 1,
    })
    expect(history.items[0].details).toEqual({ sku: 'A1' })
    expect(readPriceHistory({ items: [{ details: [1] }] }).items[0].details).toEqual({})
  })
})
