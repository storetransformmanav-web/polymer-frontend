import { describe, expect, it } from 'vitest'
import { readMatchingItems, readMatchingOptions } from './matchingItems.ts'

describe('matching items', () => {
  it('reads the chosen products, or nothing for "No"', () => {
    expect(readMatchingItems([])).toEqual([])
    expect(readMatchingItems(null)).toEqual([])
    const items = readMatchingItems([
      { variant_id: 'v1', product_title: 'Lid', variant_title: '500ml', sku: 'L-1' },
      { variant_id: 'v1', product_title: 'Lid' },
    ])
    expect(items).toEqual([{ id: 'v1', label: 'Lid – 500ml', sku: 'L-1' }])
  })

  it('reads the picker answer from items or a bare list', () => {
    expect(
      readMatchingOptions({ items: [{ id: 'a', title: 'Base', sku: 'B' }] }),
    ).toEqual([{ id: 'a', label: 'Base', sku: 'B' }])
    expect(readMatchingOptions([{ id: 'b', title: 'Lid' }])).toHaveLength(1)
    // The real answer: the list sits in variants.items.
    expect(
      readMatchingOptions({
        code: 200,
        variants: {
          items: [
            {
              product_id: 'p1',
              variant_id: 'v1',
              title: 'Plastic Boxes',
              variant_title: '0.75kg',
              sku: 'PT734',
            },
          ],
          total: 1,
        },
      }),
    ).toEqual([{ id: 'v1', label: 'Plastic Boxes – 0.75kg', sku: 'PT734' }])
    expect(readMatchingOptions('x')).toEqual([])
  })
})
