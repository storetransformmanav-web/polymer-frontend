import { describe, expect, it } from 'vitest'
import { readShopifyFields } from './shopifyFields.ts'

describe('readShopifyFields', () => {
  it('reads product[] and variant[], drops editable: false and orders by pinned_position', () => {
    const fields = readShopifyFields({
      product: [
        {
          name: 'Material',
          namespace: 'custom',
          key: 'material',
          type: 'single_line_text_field',
        },
        {
          name: 'Locked',
          namespace: 'custom',
          key: 'locked',
          type: 'x',
          editable: false,
        },
      ],
      variant: [
        { name: 'B', namespace: 'my_fields', key: 'b', type: 'number_integer' },
        {
          name: 'Unit of sale',
          namespace: 'my_fields',
          key: 'unit_of_sale',
          type: 'single_line_text_field',
          choices: ['Each', 'Box'],
          pinned_position: 1,
        },
      ],
    })
    expect(fields.product.map((f) => f.key)).toEqual(['material'])
    expect(fields.variant.map((f) => f.key)).toEqual(['unit_of_sale', 'b'])
    expect(fields.variant[0]?.choices).toEqual(['Each', 'Box'])
  })

  it('copes with a missing or odd answer', () => {
    expect(readShopifyFields(null)).toEqual({ product: [], variant: [] })
    expect(readShopifyFields({ product: 'x' })).toEqual({ product: [], variant: [] })
  })
})
