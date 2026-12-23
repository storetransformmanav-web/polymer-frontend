import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../../lib/api/endpoints.ts'
import { readSupplierList } from '../../../lib/api/suppliers.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { ProductSuppliersPanel } from './ProductSuppliersPanel.tsx'

const suppliers = readSupplierList({
  items: [
    {
      code: 'ACME01',
      name: 'Acme Ltd',
      email: 'a@example.com',
      lead_time_days: 14,
      products: 3,
    },
    { code: 'ZED02', name: '', products: 1 },
  ],
  total: 2,
  page: 1,
  page_size: 25,
  total_pages: 1,
  without_name: 1,
})

afterEach(() => vi.restoreAllMocks())

describe('ProductSuppliersPanel', () => {
  it('lists the suppliers with paging and shows an edit action only to managers', async () => {
    vi.spyOn(api.suppliers, 'list').mockResolvedValue(suppliers)
    vi.spyOn(api.products, 'operations').mockRejectedValue(new Error('none'))
    renderWithProviders(
      <ProductSuppliersPanel productId="p1" shop={undefined} canManage />,
    )
    expect(await screen.findByText('Acme Ltd')).toBeInTheDocument()
    expect(screen.getByText('Not filled in yet')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toHaveTextContent(/Showing 1 to 2 of 2/)
    expect(
      screen.getByRole('button', { name: 'Edit supplier ACME01' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Add a new supplier/ })).toBeInTheDocument()
  })

  it('hides the edit actions without manage access', async () => {
    vi.spyOn(api.suppliers, 'list').mockResolvedValue(suppliers)
    vi.spyOn(api.products, 'operations').mockRejectedValue(new Error('none'))
    renderWithProviders(
      <ProductSuppliersPanel productId="p1" shop={undefined} canManage={false} />,
    )
    expect(await screen.findByText('Acme Ltd')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit supplier/ })).toBeNull()
  })
})
