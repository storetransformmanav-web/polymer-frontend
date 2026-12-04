import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { shopDefaultApplied } from '../../../app/store/shopSlice.ts'
import { createAppStore } from '../../../app/store/store.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { readSalesOverview } from '../../../lib/api/salesOverview.ts'
import { downloadBlob } from '../../../lib/download.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { AnalyticsPage } from './AnalyticsPage.tsx'

vi.mock('../../../lib/download.ts', () => ({ downloadBlob: vi.fn() }))

const OVERVIEW = readSalesOverview({
  overview: {
    period: { date_from: '2026-11-02', date_to: '2026-12-01' },
    currency: 'GBP',
    totals: { units_sold: 3, revenue: '40.00', orders: 2 },
    levels: { top: 0, good: 0, low: 0, none: 0 },
    top_products: [],
    low_products: [],
    unsold_products: [],
    trend: [],
  },
})

async function askToExport() {
  const user = userEvent.setup()
  const store = createAppStore()
  store.dispatch(shopDefaultApplied())
  renderWithProviders(<AnalyticsPage />, { store })
  const button = screen.getByRole('button', { name: /export/i })
  await waitFor(() => expect(button).toBeEnabled())
  await user.click(button)
  return user
}

describe('exporting the sales report', () => {
  beforeEach(() => {
    vi.spyOn(api.products, 'salesOverview').mockResolvedValue(OVERVIEW)
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.mocked(downloadBlob).mockClear()
  })

  it('asks first, and saves nothing when cancelled', async () => {
    const user = await askToExport()
    expect(
      screen.getByRole('alertdialog', { name: 'Export the sales report?' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    expect(downloadBlob).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(downloadBlob).not.toHaveBeenCalled()
  })

  it('saves the file once confirmed', async () => {
    const user = await askToExport()

    await user.click(screen.getByRole('button', { name: 'Yes, export' }))

    expect(downloadBlob).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
