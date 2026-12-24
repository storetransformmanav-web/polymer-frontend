import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../../lib/api/endpoints.ts'
import {
  readDeliveryList,
  readProductOperations,
} from '../../../lib/api/productOperations.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { ProductOperationsPanel } from './ProductOperationsPanel.tsx'

const operations = readProductOperations({
  operations: {
    totals: {
      in_stock: 9300,
      allocated: 2650,
      free: 6650,
      on_order: 22000,
      website_stock: 6100,
    },
    next_delivery: '2027-01-12',
    sage_data_as_of: '2026-12-22',
    variants: [
      {
        variant_id: 'v1',
        title: 'Small',
        sku: 'KBB-S',
        in_stock: 4200,
        allocated: 1300,
        free: 2900,
        on_order: 10000,
        next_delivery: '2027-01-12',
        website_stock: 2900,
        details: { case_quantity: 500, pick_location: 'A-14-2' },
        purchasing: { supplier: 'Greenpack Ltd' },
        missing: ['pallet_quantity', 'barcode', 'sold_as'],
        missing_reasons: [
          {
            field: 'pallet_quantity',
            reason: 'staff_to_enter',
            message: 'Only kept in the CRM: staff enter it here.',
          },
          {
            field: 'sold_as',
            reason: 'staff_to_enter',
            message: 'Only kept in the CRM: staff enter it here.',
          },
          {
            field: 'barcode',
            reason: 'website_empty',
            message: 'Not filled in on the website (Shopify).',
          },
        ],
        sources: { case_quantity: 'sage' },
      },
    ],
  },
})

const deliveries = readDeliveryList({
  items: [
    {
      id: 7,
      variant_id: 'v1',
      variant_title: 'Small',
      sku: 'KBB-S',
      quantity: 10000,
      received_quantity: 0,
      outstanding: 10000,
      expected_on: '2027-01-12',
      status: 'expected',
      status_label: 'Expected',
      po_number: '40871',
      supplier: 'Greenpack Ltd',
    },
  ],
  total: 1,
  page: 1,
  total_pages: 1,
})

afterEach(() => vi.restoreAllMocks())

describe('ProductOperationsPanel', () => {
  it('shows the stock summary and points to the Variants tab for missing details', async () => {
    vi.spyOn(api.products, 'operations').mockResolvedValue(operations)
    vi.spyOn(api.products, 'deliveries').mockResolvedValue(deliveries)
    renderWithProviders(<ProductOperationsPanel productId="p1" shop="uk" canManage />)
    expect(await screen.findByText(/Sage data as of/)).toBeInTheDocument()
    expect(await screen.findByText('40871')).toBeInTheDocument()
    expect(screen.queryByText('Stock by variant')).toBeNull()
  })

  it('asks for each thing once when the tab opens', async () => {
    const ops = vi.spyOn(api.products, 'operations').mockResolvedValue(operations)
    const list = vi.spyOn(api.products, 'deliveries').mockResolvedValue(deliveries)
    renderWithProviders(<ProductOperationsPanel productId="p1" shop="uk" canManage />)
    await screen.findByText('40871')
    expect(ops).toHaveBeenCalledTimes(1)
    expect(list).toHaveBeenCalledTimes(1)
  })

  it('receives a delivery with the total so far, only after the button', async () => {
    vi.spyOn(api.products, 'operations').mockResolvedValue(operations)
    vi.spyOn(api.products, 'deliveries').mockResolvedValue(deliveries)
    const update = vi
      .spyOn(api.products, 'updateDelivery')
      .mockResolvedValue({ delivery: null, message: 'Updated.' })
    renderWithProviders(<ProductOperationsPanel productId="p1" shop="uk" canManage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Receive' }))
    expect(update).not.toHaveBeenCalled()
    const box = screen.getByLabelText('Total received so far')
    await userEvent.clear(box)
    await userEvent.type(box, '4000')
    await userEvent.click(screen.getByRole('button', { name: 'Yes, update' }))
    expect(update).toHaveBeenCalledWith(
      'p1',
      '7',
      expect.objectContaining({ received_quantity: 4000 }),
    )
    expect(await screen.findByText('Updated.')).toBeInTheDocument()
  })

  it('hides the write buttons without manage access', async () => {
    vi.spyOn(api.products, 'operations').mockResolvedValue(operations)
    vi.spyOn(api.products, 'deliveries').mockResolvedValue(deliveries)
    renderWithProviders(<ProductOperationsPanel productId="p1" canManage={false} />)
    await screen.findByText('40871')
    expect(screen.queryByRole('button', { name: 'Add delivery' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Receive' })).toBeNull()
  })
})
