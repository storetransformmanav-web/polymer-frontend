import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { WelcomeEmailsNotice } from './WelcomeEmailsNotice.tsx'

vi.mock('../../../lib/api/endpoints.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../lib/api/endpoints.ts')>()),
  api: { users: { sendWelcomeEmails: vi.fn() } },
}))
const sendWelcome = vi.mocked(api.users.sendWelcomeEmails)

describe('the welcome emails notice', () => {
  it('says how many are waiting, asks first and shows what was sent', async () => {
    const user = userEvent.setup()
    sendWelcome.mockResolvedValue({
      message: '',
      sent: 3,
      failed: 0,
      skipped: 0,
      remaining: 2,
      people: [],
    })
    const onView = vi.fn()
    renderWithProviders(
      <WelcomeEmailsNotice pending={5} viewing={false} canSend onView={onView} />,
    )

    expect(
      screen.getByText('5 employees haven’t received their welcome email yet.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'View them' }))
    expect(onView).toHaveBeenCalledWith(true)

    await user.click(screen.getByRole('button', { name: 'Send welcome emails' }))
    expect(screen.getByText('Send the welcome email to 5 employees?')).toBeInTheDocument()
    expect(sendWelcome).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Yes, send' }))

    expect(sendWelcome).toHaveBeenCalledWith(undefined)
    expect(
      await screen.findByText('3 welcome emails sent · 2 still waiting: press again'),
    ).toBeInTheDocument()
  })

  it('has no Send button for someone who cannot manage users', () => {
    renderWithProviders(
      <WelcomeEmailsNotice
        pending={2}
        viewing={false}
        canSend={false}
        onView={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: 'View them' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Send welcome emails' }),
    ).not.toBeInTheDocument()
  })

  it('shows nothing when nobody is waiting', () => {
    const { container } = renderWithProviders(
      <WelcomeEmailsNotice pending={0} viewing={false} canSend onView={vi.fn()} />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('keeps the question open with the backend’s message on a 503', async () => {
    const user = userEvent.setup()
    sendWelcome.mockRejectedValue(
      new ApiError('Email is not set up on the server.', { status: 503 }),
    )
    renderWithProviders(
      <WelcomeEmailsNotice pending={1} viewing={false} canSend onView={vi.fn()} />,
    )
    await user.click(screen.getByRole('button', { name: 'Send welcome emails' }))
    await user.click(screen.getByRole('button', { name: 'Yes, send' }))
    expect(
      await screen.findByText('Email is not set up on the server.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Yes, send' })).toBeInTheDocument()
  })
})
