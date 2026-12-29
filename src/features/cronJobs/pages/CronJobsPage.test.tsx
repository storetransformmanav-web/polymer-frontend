import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../../lib/api/client.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { CronJobsPage } from './CronJobsPage.tsx'

const JOB = {
  key: 'products',
  label: 'Products sync',
  group: 'shopify_sync',
  what: 'Reads changed products from Shopify.',
  when: 'Daily at 05:00 London time',
  entries: [{ path: '/api/cron/sync/products/gmt', schedule: '0 5 * * *' }],
  switched_on: true,
  off_reasons: [],
  health: 'working',
  health_label: 'Working',
  next_run_local: '2026-12-30T05:00:00Z',
  last_called_at: '2026-12-29T05:00:00Z',
  last_status: 'done',
  last_run_numbers: [{ label: 'Products changed', value: 12 }],
  last_7_days: { runs: 7, done: 6, partial: 0, skipped: 0, failed: 1 },
}
const OFF = {
  ...JOB,
  key: 'inventory',
  label: 'Inventory sync',
  switched_on: false,
  off_reasons: ['No store is connected.'],
  last_run_numbers: [],
  health: 'switched_off',
  health_label: 'Switched off',
}

const get = vi.spyOn(apiClient, 'get')

function renderAt(path: string) {
  return renderWithProviders(
    <Routes>
      <Route path="/cron-jobs/*" element={<CronJobsPage />} />
    </Routes>,
    { route: path },
  )
}

describe('CronJobsPage', () => {
  beforeEach(() => {
    get.mockReset()
    get.mockImplementation((path: string, config?: unknown) => {
      if (path === '/cron-jobs') {
        return Promise.resolve({
          cron_password_set: false,
          total_jobs: 2,
          timezone: 'Europe/London',
          summary: { working: 1, late: 0, failing: 0, switched_off: 1, never_run: 0 },
          jobs: [JOB, OFF],
        })
      }
      if (path === '/cron-jobs/products') {
        void config
        return Promise.resolve({
          cron_job: {
            job: JOB,
            runs: [
              {
                id: 1,
                called_at: '2026-12-29T05:00:00Z',
                seconds: 41,
                status: 'done',
                status_label: 'Done',
                message: 'Finished fine.',
                numbers: [],
                test: true,
              },
            ],
            counts: { all: 1, done: 1, partial: 0, skipped: 0, failed: 0 },
            page: 1,
            page_size: 25,
            total: 1,
            total_pages: 1,
            has_next: false,
            sync_runs: [],
          },
        })
      }
      return Promise.reject(new Error(`unexpected ${path}`))
    })
  })

  it('shows the figures, the password banner, each job and why a switched-off one is off', async () => {
    renderAt('/cron-jobs')
    expect(await screen.findByText('Products sync')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Scheduled jobs are refused: the cron password is not set on the server.',
    )
    expect(screen.getByText('Not called on time')).toBeInTheDocument()
    expect(screen.getByText('Products changed: 12')).toBeInTheDocument()
    expect(screen.getByText('No store is connected.')).toBeInTheDocument()
  })

  it('narrows the list to one health when a figure card is pressed, and back when pressed again', async () => {
    const user = userEvent.setup()
    renderAt('/cron-jobs')
    await screen.findByText('Products sync')

    await user.click(screen.getByRole('button', { name: /Switched off/ }))
    expect(screen.queryByText('Products sync')).toBeNull()
    expect(screen.getByText('Inventory sync')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Switched off/ }))
    expect(screen.getByText('Products sync')).toBeInTheDocument()
  })

  it('opens a job in the same page as a tab, with its calls and a Test mark', async () => {
    const user = userEvent.setup()
    renderAt('/cron-jobs')
    await user.click(await screen.findByRole('link', { name: 'Products sync' }))

    expect(
      await screen.findByText('Reads changed products from Shopify.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /Calls/ }))
    expect(await screen.findByText('Finished fine.')).toBeInTheDocument()
    expect(screen.getByText('Test')).toBeInTheDocument()
    expect(screen.getByLabelText('Status')).toHaveDisplayValue('All calls (1)')
    expect(screen.getByRole('navigation', { name: 'Open cron jobs' })).toBeInTheDocument()
  })

  it('asks for a status and without test calls when chosen', async () => {
    const user = userEvent.setup()
    renderAt('/cron-jobs/products')
    await user.click(await screen.findByRole('tab', { name: /Calls/ }))
    await screen.findByText('Finished fine.')
    get.mockClear()

    await user.selectOptions(screen.getByLabelText('Status'), 'done')
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith('/cron-jobs/products', {
        params: { page: 1, page_size: 25, status: 'done' },
      }),
    )
    await user.click(screen.getByLabelText('Hide manual test calls'))
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith('/cron-jobs/products', {
        params: { page: 1, page_size: 25, status: 'done', include_tests: false },
      }),
    )
  })
})
