import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { shopDefaultApplied } from '../../../app/store/shopSlice.ts'
import { createAppStore } from '../../../app/store/store.ts'
import { ApiError } from '../../../lib/api/ApiError.ts'
import { api, dispositionFilename } from '../../../lib/api/endpoints.ts'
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
    vi.spyOn(api.products, 'salesExport').mockResolvedValue({
      // Only `text()` is read; a plain object needs nothing from jsdom's Blob.
      blob: { text: async () => 'Product sales report\r\nStore,Test\r\n' } as Blob,
      filename: 'sales_report_polymer-uk_20261102-20261201.csv',
      total: 25,
    })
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

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await waitFor(() => expect(downloadBlob).toHaveBeenCalledTimes(1))
    expect(vi.mocked(downloadBlob).mock.calls[0][0]).toBe(
      'sales_report_polymer-uk_20261102-20261201.xlsx',
    )
    // The default period: no dates are sent, as on the dashboard.
    expect(api.products.salesExport).toHaveBeenCalledWith({}, expect.any(AbortSignal))
    expect(screen.getByText(/Exported 25 products to/)).toBeInTheDocument()
  })

  it('shows the server’s message when the export is refused', async () => {
    vi.mocked(api.products.salesExport).mockRejectedValue(
      new ApiError('You can’t view orders.', { status: 403 }),
    )
    const user = await askToExport()

    await user.click(screen.getByRole('button', { name: 'Yes, export' }))

    expect(await screen.findByText('You can’t view orders.')).toBeInTheDocument()
    expect(downloadBlob).not.toHaveBeenCalled()
  })
})

describe('the file name the server gives', () => {
  it('is read from Content-Disposition, without folders', () => {
    expect(dispositionFilename('attachment; filename="sales_report_a.csv"')).toBe(
      'sales_report_a.csv',
    )
    expect(dispositionFilename("attachment; filename*=UTF-8''sales%20a.csv")).toBe(
      'sales a.csv',
    )
    expect(dispositionFilename('attachment; filename=../x.csv')).toBe('.._x.csv')
    expect(dispositionFilename('')).toBe('')
  })
})
