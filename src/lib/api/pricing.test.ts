import { describe, expect, it } from 'vitest'
import { readPriceList, readPriceLists, readPrices, readPriceWrite } from './pricing.ts'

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
})
