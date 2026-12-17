import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../../lib/api/endpoints.ts'
import { productSalesResponseSchema } from '../../../lib/api/productSales.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { ProductSalesPanel } from './ProductSalesPanel.tsx'

const answer = {
  code: 200,
  sales: {
    product_id: 'p1',
    currency: 'GBP',
    period: {
      date_from: '2026-11-18',
      date_to: '2026-12-17',
      days: 30,
      previous_from: '2026-10-19',
      previous_to: '2026-11-17',
      group_by: 'day',
    },
    units_sold: 0,
    revenue: '0',
    orders: 0,
    customers: 0,
    average_price: null,
    units_change_percent: null,
    revenue_change_percent: null,
    last_sold_on: null,
    rank: null,
    ranked_products: 1200,
    level: 'none',
    label: 'No sales',
    trend: [
      {
        period_start: '2026-11-18',
        units_sold: 0,
        revenue: '0',
        orders: 0,
        profit: null,
      },
    ],
    variants: [],
    top_customers: [],
    profit: null,
    costs_hidden: false,
  },
}

afterEach(() => vi.restoreAllMocks())

describe('ProductSalesPanel', () => {
  it('shows an empty period with the default request', async () => {
    const sales = vi
      .spyOn(api.products, 'sales')
      .mockResolvedValue(productSalesResponseSchema.parse(answer).sales)
    renderWithProviders(<ProductSalesPanel productId="p1" shop="uk" />)

    expect(await screen.findByText('No sales')).toBeInTheDocument()
    expect(screen.getByText('No variant sold in this period.')).toBeInTheDocument()
    expect(screen.queryByText('Profit')).not.toBeInTheDocument()
    expect(sales).toHaveBeenCalledWith('p1', { group_by: 'auto', shop: 'uk' })

    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: /Group by/ }),
      'week',
    )
    expect(sales).toHaveBeenLastCalledWith('p1', { group_by: 'week', shop: 'uk' })
  })

  it('lists variants and customers', async () => {
    vi.spyOn(api.products, 'sales').mockResolvedValue(
      productSalesResponseSchema.parse({
        sales: {
          ...answer.sales,
          units_sold: 3,
          revenue: '30.00',
          variants: [{ variant_id: 'v1', title: 'Small', units_sold: 3, revenue: '30' }],
          top_customers: [{ customer_id: 'c1', name: 'Test Buyer', revenue: '30' }],
        },
      }).sales,
    )
    renderWithProviders(<ProductSalesPanel productId="p1" />)

    const variants = await screen.findByRole('region', { name: 'Sales by variant' })
    expect(within(variants).getByText('Small')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Test Buyer' })).toHaveAttribute(
      'href',
      '/customers/c1',
    )
  })
})
