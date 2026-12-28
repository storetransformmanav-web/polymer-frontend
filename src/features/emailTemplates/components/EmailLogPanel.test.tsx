import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../../lib/api/client.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { EmailLogPanel } from './EmailLogPanel.tsx'

const ROW = {
  id: 21500,
  sent_at: '2026-12-28T12:34:03Z',
  kind: 'leave_approved',
  kind_label: 'Leave approved',
  subject: 'Your leave is approved',
  from_email: 'noreply@example.com',
  to_email: 's***@example.com',
  to_name: 'Sarah Jones',
  sent_by: null,
  sent_by_label: 'Automatic',
  status: 'failed',
  error: 'Mailbox is full',
  preview: 'Hi Sarah',
  attachments: [],
  has_copy: false,
}

describe('EmailLogPanel', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(apiClient, 'get').mockImplementation((path: string) => {
      if (path === '/email-log') {
        return Promise.resolve({
          items: [ROW],
          counts: { all: 3, sent: 2, failed: 1 },
          page: 1,
          page_size: 25,
          total: 1,
          total_pages: 1,
          has_next: false,
        })
      }
      if (path === '/email-log/21500') {
        return Promise.resolve({
          email: { ...ROW, html: null, html_note: 'Logged before 28 Dec 2026.' },
        })
      }
      return Promise.reject(new Error(`unexpected ${path}`))
    })
  })

  it('lists emails and shows the failure reason', async () => {
    renderWithProviders(<EmailLogPanel visible />)
    expect((await screen.findAllByText('Your leave is approved')).length).toBeGreaterThan(
      0,
    )
    expect(screen.getAllByText('Mailbox is full').length).toBeGreaterThan(0)
  })

  it('asks only the failed ones when Failed is chosen in Filters', async () => {
    const user = userEvent.setup()
    renderWithProviders(<EmailLogPanel visible />)
    await screen.findAllByText('Your leave is approved')
    await user.click(screen.getByRole('button', { name: /Filters/ }))
    await user.selectOptions(screen.getByLabelText('Status'), 'failed')
    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith(
        '/email-log',
        expect.objectContaining({
          params: expect.objectContaining({ status: 'failed' }),
        }),
      ),
    )
  })

  it('opens the preview panel and explains an email with no stored copy', async () => {
    const user = userEvent.setup()
    renderWithProviders(<EmailLogPanel visible />)
    await screen.findAllByText('Your leave is approved')
    await user.click(screen.getAllByRole('button', { name: /View email/ })[0])
    expect(await screen.findByText('No stored copy of this email')).toBeInTheDocument()
    expect(screen.getByText('Logged before 28 Dec 2026.')).toBeInTheDocument()
    expect(screen.getByText('Why it failed')).toBeInTheDocument()
  })
})
