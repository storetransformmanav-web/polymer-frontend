import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { readPayrollConfirm } from '../../../lib/api/payroll.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { ConfirmPayDialog } from './ConfirmPayDialog.tsx'

const skipped = (reason: string, canAccept: boolean) =>
  readPayrollConfirm({
    changed: [],
    skipped: [
      {
        employee_code: 'PBP-2001',
        full_name: 'Alex Morgan',
        reason,
        can_accept: canAccept,
      },
    ],
  })

const openDialog = (onDone = vi.fn()) => {
  renderWithProviders(
    <ConfirmPayDialog
      request={{
        status: 'confirmed',
        employees: [{ code: 'PBP-2001', name: 'Alex Morgan' }],
      }}
      dateFrom="2026-11-01"
      periodLabel="November 2026"
      onClose={() => {}}
      onDone={onDone}
    />,
  )
  return onDone
}

const button = (name: string) => screen.queryByRole('button', { name })

afterEach(() => vi.restoreAllMocks())

describe('confirming one employee’s pay', () => {
  it('closes with the backend’s message once it is saved', async () => {
    const user = userEvent.setup()
    const confirm = vi
      .spyOn(api.hr, 'confirmPayroll')
      .mockResolvedValue(readPayrollConfirm({ message: 'Pay confirmed.' }))
    const done = openDialog()

    await user.click(screen.getByRole('button', { name: 'Yes, confirm' }))

    expect(confirm).toHaveBeenCalledWith({
      employees: ['PBP-2001'],
      status: 'confirmed',
      month: '2026-11',
    })
    expect(done).toHaveBeenCalledWith('Pay confirmed.')
  })

  it('stays open, saying nothing was saved, when even accepting the warnings is refused', async () => {
    const user = userEvent.setup()
    const confirm = vi
      .spyOn(api.hr, 'confirmPayroll')
      .mockResolvedValueOnce(skipped('A check-out is missing.', true))
      .mockResolvedValueOnce(skipped('This month is paid.', false))
    const done = openDialog()

    await user.click(screen.getByRole('button', { name: 'Yes, confirm' }))
    expect(
      await screen.findByText('Alex Morgan: A check-out is missing.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirm anyway' }))

    expect(confirm).toHaveBeenLastCalledWith(
      expect.objectContaining({ accept_warnings: true }),
    )
    expect(
      await screen.findByText('Alex Morgan: This month is paid.'),
    ).toBeInTheDocument()
    expect(screen.getByText(/^Nothing was saved\./)).toBeInTheDocument()
    // Never closed as if saved, and nothing left that would send the same again.
    expect(done).not.toHaveBeenCalled()
    expect(button('Confirm anyway')).not.toBeInTheDocument()
    expect(button('Yes, confirm')).not.toBeInTheDocument()
  })

  it('stays open when the backend refuses even with the warnings accepted', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'confirmPayroll')
      .mockRejectedValueOnce(new ApiError('Check the warnings first.', { status: 409 }))
      .mockRejectedValueOnce(new ApiError('This month is paid.', { status: 409 }))
    const done = openDialog()

    await user.click(screen.getByRole('button', { name: 'Yes, confirm' }))
    await user.click(await screen.findByRole('button', { name: 'Confirm anyway' }))

    expect(await screen.findByText('This month is paid.')).toBeInTheDocument()
    expect(done).not.toHaveBeenCalled()
    expect(button('Confirm anyway')).not.toBeInTheDocument()
  })

  it('can be tried again after a lost connection', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'confirmPayroll')
      .mockRejectedValueOnce(new ApiError('Check the warnings first.', { status: 409 }))
      .mockRejectedValueOnce(new ApiError('No connection.', {}))
    openDialog()

    await user.click(screen.getByRole('button', { name: 'Yes, confirm' }))
    await user.click(await screen.findByRole('button', { name: 'Confirm anyway' }))

    expect(await screen.findByText('No connection.')).toBeInTheDocument()
    expect(button('Confirm anyway')).toBeEnabled()
  })
})
