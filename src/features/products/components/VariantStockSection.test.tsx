import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../../lib/api/endpoints.ts'
import { readProductOperations } from '../../../lib/api/productOperations.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { VariantKpis, VariantStockSection } from './VariantStockSection.tsx'

const operations = readProductOperations({
  operations: {
    sage_data_as_of: '2026-12-22',
    variants: [
      {
        variant_id: 'v1',
        title: 'Small',
        sku: 'KBB-S',
        in_stock: 4200,
        free: 2900,
        details: {
          case_quantity: 500,
          pick_location: 'A-14-2',
          case_size: { length: 300, width: 200, height: 100 },
        },
        purchasing: { supplier: { name: 'Greenpack Ltd', code: 'GRE001' } },
        missing: ['pallet_quantity'],
        missing_reasons: [
          { field: 'pallet_quantity', reason: 'staff', message: 'Only kept in the CRM.' },
        ],
        sources: { case_quantity: 'sage' },
      },
    ],
  },
})

afterEach(() => vi.restoreAllMocks())

describe('VariantKpis', () => {
  it("shows the variant's Sage stock as figure cards", async () => {
    vi.spyOn(api.products, 'operations').mockResolvedValue(operations)
    renderWithProviders(<VariantKpis productId="p1" shop="uk" variantId="v1" />)
    expect(await screen.findByText('4,200')).toBeInTheDocument()
    expect(screen.getByText('In stock')).toBeInTheDocument()
    expect(screen.getByText('Free to sell')).toBeInTheDocument()
    expect(screen.getByText('None due')).toBeInTheDocument()
    expect(screen.getByText('2,900')).toBeInTheDocument()
  })
})

describe('VariantStockSection', () => {
  it("shows the chosen variant's stock, grouped details and what is missing", async () => {
    vi.spyOn(api.products, 'operations').mockResolvedValue(operations)
    renderWithProviders(<VariantStockSection productId="p1" shop="uk" variantId="v1" />)
    expect(await screen.findByText('A-14-2')).toBeInTheDocument()
    expect(screen.getByText('300 × 200 × 100')).toBeInTheDocument()
    // Purchasing and the supplier live on the Suppliers & costs tab.
    expect(screen.queryByText('Greenpack Ltd (GRE001)')).toBeNull()
    expect(screen.queryByText('Purchasing')).toBeNull()
    expect(screen.queryByText('Still to fill in', { exact: false })).toBeNull()
  })

  it('finds the variant by SKU and says so when Sage has none', async () => {
    vi.spyOn(api.products, 'operations').mockResolvedValue(operations)
    const { unmount } = renderWithProviders(
      <VariantStockSection productId="p1" shop="uk" variantId="other" sku="KBB-S" />,
    )
    expect(await screen.findByText('A-14-2')).toBeInTheDocument()
    unmount()
    renderWithProviders(
      <VariantStockSection productId="p2" shop="uk" variantId="zzz" sku="NOPE" />,
    )
    expect(await screen.findByText(/not found in Sage/)).toBeInTheDocument()
  })
})
