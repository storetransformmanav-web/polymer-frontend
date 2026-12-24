import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { readSageStockDetail } from '../../../lib/api/sageStock.ts'
import { WebPanel } from './SageStockWeb.tsx'

describe('Sage Stock Shopify links', () => {
  it('opens a linked product title in a new tab', () => {
    const detail = readSageStockDetail({
      item: {
        stock_code: 'MC46',
        shopify: [
          {
            product_id: 'product/123',
            variant_id: 'variant-456',
            title: 'Microwaveable Container',
            variant_title: '1000cc',
            sku: 'MC46',
          },
        ],
      },
    })

    renderWithProviders(<WebPanel detail={detail} />)

    const title = screen.getByRole('link', { name: 'Microwaveable Container' })
    expect(title).toHaveAttribute('href', '/products/product%2F123')
    expect(title).toHaveAttribute('target', '_blank')
    expect(title).toHaveAttribute('rel', 'noopener noreferrer')
  })
})
