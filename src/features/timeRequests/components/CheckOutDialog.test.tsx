import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { googleSignIn } from '../../../app/store/authSlice.ts'
import { createAppStore } from '../../../app/store/store.ts'
import type { AttendanceRequest } from '../../../lib/api/attendanceRequests.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { CheckOutDialog } from './CheckOutDialog.tsx'

const DAY = { workDate: '2026-12-03', checkIn: '09:00', openBreak: '' }
afterEach(() => vi.restoreAllMocks())

describe('CheckOutDialog', () => {
  it('sends an employee’s own request without `employee`', async () => {
    const user = userEvent.setup()
    const create = vi
      .spyOn(api.hr, 'createAttendanceRequest')
      .mockResolvedValue({ request: null, message: 'Sent.' })
    const done = vi.fn()
    renderWithProviders(<CheckOutDialog day={DAY} onClose={vi.fn()} onDone={done} />)

    await user.type(screen.getByLabelText('Check out time'), '18:30')
    await user.type(screen.getByLabelText('Reason'), 'Forgot to check out')
    await user.click(screen.getByRole('button', { name: 'Send request' }))

    expect(create).toHaveBeenCalledWith({
      work_date: '2026-12-03',
      end_time: '18:30',
      reason: 'Forgot to check out',
    })
    expect(done).toHaveBeenCalledWith('Sent.', '18:30', false)
  })

  it('adds Break Out then Check Out for HR when the break end is missing', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'attendanceMissingTaps').mockResolvedValue([
      'break_out',
      'check_out',
    ])
    const punch = vi
      .spyOn(api.hr, 'addAttendancePunch')
      .mockResolvedValue({ message: 'Added.' })
    renderWithProviders(
      <CheckOutDialog
        day={{ ...DAY, openBreak: '13:00' }}
        employee={{ ref: 'PBP-1001', name: 'Alex Morgan' }}
        onClose={vi.fn()}
        onDone={vi.fn()}
      />,
    )

    await user.type(await screen.findByLabelText('Break end time'), '13:30')
    await user.type(screen.getByLabelText('Check out time'), '18:30')
    await user.type(screen.getByLabelText('Reason'), 'Forgot')
    await user.click(screen.getByRole('button', { name: 'Add both' }))

    expect(punch.mock.calls.map(([body]) => [body.action, body.punched_at])).toEqual([
      ['break_out', '2026-12-03T13:30:00'],
      ['check_out', '2026-12-03T18:30:00'],
    ])
  })

  it('approves an administrator’s own request at once', async () => {
    const user = userEvent.setup()
    const made = { id: '7', status: 'pending' } as AttendanceRequest
    vi.spyOn(api.hr, 'createAttendanceRequest').mockResolvedValue({
      request: made,
      message: 'Sent.',
    })
    const approve = vi.spyOn(api.hr, 'attendanceRequestAction').mockResolvedValue({
      request: { ...made, status: 'approved' },
      message: 'Approved.',
    })
    const done = vi.fn()
    const store = createAppStore()
    store.dispatch(
      googleSignIn.fulfilled(
        {
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          user: {
            id: 'me',
            email: 'admin@example.com',
            full_name: 'A',
            phone: null,
            role: 'admin',
            is_active: true,
            last_login_at: null,
          },
        },
        'request-id',
        { credential: 'credential', nonce: 'test-nonce-0123456789' },
      ),
    )
    renderWithProviders(<CheckOutDialog day={DAY} onClose={vi.fn()} onDone={done} />, {
      store,
    })

    await user.type(screen.getByLabelText('Check out time'), '18:30')
    await user.type(screen.getByLabelText('Reason'), 'Forgot')
    await user.click(screen.getByRole('button', { name: 'Send request' }))

    expect(approve.mock.calls[0]?.slice(0, 2)).toEqual(['7', 'approve'])
    expect(done).toHaveBeenCalledWith('Approved.', '18:30', true)
  })
})
