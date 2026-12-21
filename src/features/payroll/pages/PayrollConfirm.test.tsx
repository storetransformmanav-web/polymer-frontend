import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NAV_ENTRIES, isNavGroup } from '../../../app/router/navigation.ts'
import { googleSignIn } from '../../../app/store/authSlice.ts'
import { createAppStore } from '../../../app/store/store.ts'
import { visibleNavEntries } from '../../../hooks/useAccess.ts'
import { ApiError } from '../../../lib/api/ApiError.ts'
import { api, type AuthUser } from '../../../lib/api/endpoints.ts'
import {
  employeePayrollResponseSchema,
  payrollResponseSchema,
  readPayrollConfirm,
} from '../../../lib/api/payroll.ts'
import { payslipResponseSchema } from '../../../lib/api/payslips.ts'
import { readSalaryRecord } from '../../../lib/api/salary.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import {
  DEFAULT_PAYROLL_FILTERS,
  defaultPayrollFilters,
  ukMonth,
  viewOnlyFilters,
} from '../hooks/usePayroll.ts'
import { MyPayPage } from './MyPayPage.tsx'
import { PayrollPage } from './PayrollPage.tsx'

const ROW = {
  employee: { user_id: 'u-1', employee_code: 'PBP-2001', full_name: 'Alex Morgan' },
  pay: { total_pay: 2120, total_pay_text: '£2,120.00', net_pay: '1819.74' },
  confirmation: {
    status: 'not_confirmed',
    label: 'Not confirmed',
    can_confirm: true,
    can_undo: false,
  },
  confirmed_by: null,
}
const PERIOD = {
  kind: 'month',
  label: 'November 2026',
  date_from: '2026-11-01',
  date_to: '2026-11-30',
}
const answer = (row: object) =>
  payrollResponseSchema.parse({
    period: PERIOD,
    settings: { currency: 'GBP' },
    items: [row],
    totals: {},
    page: 1,
    page_size: 50,
    total: 1,
    total_pages: 1,
  })

function signedIn(role: string, permissions: AuthUser['permissions']) {
  const store = createAppStore()
  act(() => {
    store.dispatch(
      googleSignIn.fulfilled(
        {
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          user: {
            id: 'me',
            email: 'admin@example.com',
            full_name: 'A',
            phone: null,
            role,
            is_active: true,
            last_login_at: null,
            permissions,
          },
        },
        'request-id',
        { credential: 'credential', nonce: 'test-nonce-0123456789' },
      ),
    )
  })
  return store
}

const open = (store: ReturnType<typeof createAppStore>, route = '/hrms/payroll') =>
  renderWithProviders(
    <Routes>
      <Route path="hrms/payroll/*" element={<PayrollPage />} />
    </Routes>,
    { route, store },
  )

const HR = { payroll: { view: true, manage: true } }
const FINANCE = { payroll: { view: true, manage: false } }
const paths = (role: string, permissions?: AuthUser['permissions']) =>
  visibleNavEntries(permissions, NAV_ENTRIES, role).flatMap((entry) =>
    isNavGroup(entry) ? entry.items.map((item) => item.to) : [entry.to],
  )

afterEach(() => vi.restoreAllMocks())

describe('who sees Payroll', () => {
  it('shows Payroll only with the permission or an admin role, and My Payslips to everyone', () => {
    expect(paths('finance', FINANCE)).toContain('/hrms/payroll')
    expect(paths('finance', FINANCE)).not.toContain('/hrms/settings')
    expect(paths('driver')).not.toContain('/hrms/payroll')
    expect(paths('office')).not.toContain('/hrms/payroll')
    expect(paths('admin')).toContain('/hrms/payroll')
    for (const role of ['driver', 'office', 'warehouse_staff', 'finance', 'admin']) {
      expect(paths(role)).toContain('/hrms/my-pay')
    }
  })

  it('asks only for “me” on My Payslips, and offers no changes', async () => {
    const user = userEvent.setup()
    const list = vi.spyOn(api.hr, 'payroll')
    const record = vi.spyOn(api.hr, 'salaryRecord')
    const own = vi.spyOn(api.hr, 'employeePayroll').mockResolvedValue(
      employeePayrollResponseSchema.parse({
        period: PERIOD,
        settings: {},
        row: {
          ...ROW,
          pay: null,
          note: 'Pay is worked out after the month ends.',
          can_confirm: true,
          can_undo: true,
        },
        days: [],
      }),
    )
    const slip = vi.spyOn(api.hr, 'payslip').mockResolvedValue(
      payslipResponseSchema.parse({
        payslip: {
          month: '2026-11',
          stage: 'processing',
          problem: 'Your pay is being worked out.',
          salary_text: '£24,000.00 a year',
        },
      }),
    )
    renderWithProviders(<MyPayPage />, {
      route: '/hrms/my-pay?month=2026-11',
      store: signedIn('driver', {}),
    })

    expect(
      await screen.findByText('Pay is worked out after the month ends.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Payslip' }))
    expect(await screen.findByText('Your pay is being worked out.')).toBeInTheDocument()
    expect(own.mock.calls.every((call) => call[0] === 'me')).toBe(true)
    expect(slip).toHaveBeenCalledWith('me', '2026-11')
    expect(screen.queryByRole('button', { name: /PDF/ })).not.toBeInTheDocument()
    for (const name of ['Confirm', 'Mark as paid', 'Edit amounts', 'Download CSV']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
    expect(list).not.toHaveBeenCalled()
    expect(record).not.toHaveBeenCalled()
  })
})

describe('where Payroll opens', () => {
  afterEach(() => sessionStorage.clear())

  it('is last month, on the UK clock', () => {
    expect(defaultPayrollFilters(new Date('2026-12-18T10:00:00Z')).anchor).toBe('2026-11')
    expect(ukMonth(-1, new Date('2027-01-10T10:00:00Z'))).toBe('2026-12')
    // 23:30 on 31 March in UTC is already 1 April in London.
    expect(ukMonth(-1, new Date('2027-03-31T23:30:00Z'))).toBe('2027-03')
    expect(ukMonth(0, new Date('2026-12-18T10:00:00Z'))).toBe('2026-12')
  })

  it('asks for last month first, with nothing for Clear All to clear', async () => {
    const list = vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    open(signedIn('hr', HR))
    await screen.findByRole('link', { name: 'Alex Morgan' })
    expect(list.mock.calls[0]![0]).toMatchObject({ period: 'month', month: ukMonth(-1) })
    expect(screen.getByRole('button', { name: /clear all/i })).toBeDisabled()
  })

  it('goes back to last month from another month with Clear All', async () => {
    const user = userEvent.setup()
    sessionStorage.setItem(
      'polymer-crm:payroll-filters',
      JSON.stringify({
        user: 'me',
        filters: { ...DEFAULT_PAYROLL_FILTERS, anchor: '2026-06' },
      }),
    )
    const list = vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    open(signedIn('hr', HR))
    await screen.findByRole('link', { name: 'Alex Morgan' })
    expect(list.mock.calls[0]![0]).toMatchObject({ month: '2026-06' })

    await user.click(screen.getByRole('button', { name: /clear all/i }))
    await waitFor(() =>
      expect(list.mock.lastCall![0]).toMatchObject({
        period: 'month',
        month: ukMonth(-1),
      }),
    )
  })

  it('treats a period saved with no month as last month', async () => {
    sessionStorage.setItem(
      'polymer-crm:payroll-filters',
      JSON.stringify({ user: 'me', filters: DEFAULT_PAYROLL_FILTERS }),
    )
    const list = vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    open(signedIn('hr', HR))
    await screen.findByRole('link', { name: 'Alex Morgan' })
    expect(list.mock.calls[0]![0]).toMatchObject({ month: ukMonth(-1) })
  })

  it('opens an employee’s page with no month in the address on last month', async () => {
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    vi.spyOn(api.hr, 'salaryRecord').mockResolvedValue(readSalaryRecord({}))
    const employee = vi.spyOn(api.hr, 'employeePayroll').mockResolvedValue(
      employeePayrollResponseSchema.parse({
        period: PERIOD,
        settings: {},
        row: ROW,
        days: [],
      }),
    )
    open(signedIn('hr', HR), '/hrms/payroll/PBP-2001')
    await waitFor(() => expect(employee).toHaveBeenCalled())
    expect(employee.mock.calls[0]![1]).toMatchObject({
      period: 'month',
      month: ukMonth(-1),
    })
  })
})

describe('confirming pay', () => {
  it('sends the ticked employees for the month, with no window', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    const confirm = vi
      .spyOn(api.hr, 'confirmPayroll')
      .mockResolvedValue(readPayrollConfirm({ message: 'Pay confirmed.' }))
    open(signedIn('hr', HR))

    await user.click(await screen.findByRole('checkbox', { name: 'Select Alex Morgan' }))
    await user.click(screen.getByRole('button', { name: 'Yes, confirm (1)' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(confirm).toHaveBeenCalledWith({
      month: '2026-11',
      employees: ['PBP-2001'],
      status: 'confirmed',
    })
    expect(await screen.findByText('Pay confirmed.')).toBeInTheDocument()
    // Still ticked, ready for Mark as paid.
    expect(screen.getByText('1 selected')).toBeInTheDocument()
  })

  it('offers Mark as paid only once the ticked people are confirmed', async () => {
    const user = userEvent.setup()
    const CONFIRMED = {
      ...ROW,
      confirmation: { status: 'confirmed', label: 'Confirmed', can_confirm: false },
      can_confirm: false,
    }
    const confirm = vi
      .spyOn(api.hr, 'confirmPayroll')
      .mockResolvedValue(readPayrollConfirm({ message: 'Pay confirmed.' }))
    vi.spyOn(api.hr, 'payroll').mockImplementation(async () =>
      answer(confirm.mock.calls.length ? CONFIRMED : { ...ROW, can_confirm: true }),
    )
    const pay = vi
      .spyOn(api.hr, 'payPayslips')
      .mockResolvedValue({ message: 'Marked as paid.' })
    open(signedIn('hr', HR))

    await user.click(await screen.findByRole('checkbox', { name: 'Select Alex Morgan' }))
    expect(screen.getByRole('button', { name: 'Yes, confirm (1)' })).toBeEnabled()
    const off = screen.getByRole('button', { name: 'Mark as paid (0)' })
    expect(off).toHaveAttribute('aria-disabled', 'true')
    expect(off).toHaveAccessibleDescription('Confirm first, then mark as paid.')

    await user.click(screen.getByRole('button', { name: 'Yes, confirm (1)' }))
    const markPaid = await screen.findByRole('button', { name: 'Mark as paid (1)' })
    await waitFor(() => expect(markPaid).not.toHaveAttribute('aria-disabled'))
    expect(screen.getByRole('button', { name: 'Yes, confirm (0)' })).toBeDisabled()
    expect(
      screen.queryByText('Confirm first, then mark as paid.'),
    ).not.toBeInTheDocument()

    await user.click(markPaid)
    const dialog = screen.getByRole('dialog', { name: 'Mark as paid' })
    await user.click(within(dialog).getByRole('button', { name: 'Mark as paid' }))
    await user.click(within(dialog).getByRole('button', { name: 'Yes, mark as paid' }))
    expect(pay).toHaveBeenCalledWith(
      expect.objectContaining({ month: '2026-11', employees: ['PBP-2001'] }),
    )
  })

  it('stays Yes after saving, even when the rows carry no status', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(
      answer({ employee: ROW.employee, pay: ROW.pay, can_confirm: true }),
    )
    const confirm = vi
      .spyOn(api.hr, 'confirmPayroll')
      .mockResolvedValue(readPayrollConfirm({ message: 'Pay confirmed.' }))
    open(signedIn('hr', HR))

    const yes = await screen.findByRole('button', {
      name: 'Confirm pay for Alex Morgan',
    })
    await user.click(yes)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ employees: ['PBP-2001'], status: 'confirmed' }),
    )
    expect(await screen.findByText('Pay confirmed.')).toBeInTheDocument()
    // Once confirmed there is nothing left to press.
    expect(yes).not.toBeInTheDocument()
  })

  it('accepts the warnings by itself, stays Yes and says why', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payroll')
      .mockResolvedValueOnce(answer(ROW))
      .mockResolvedValue(
        answer({ ...ROW, confirmation: { status: 'confirmed', label: 'Confirmed' } }),
      )
    const confirm = vi
      .spyOn(api.hr, 'confirmPayroll')
      .mockResolvedValueOnce(
        readPayrollConfirm({
          changed: [],
          skipped: [
            {
              employee_code: 'PBP-2001',
              full_name: 'Alex Morgan',
              reason: 'Please check first: no salary is saved.',
              can_accept: true,
            },
          ],
        }),
      )
      .mockResolvedValue(readPayrollConfirm({ message: 'Pay confirmed.' }))
    open(signedIn('hr', HR))

    const yes = await screen.findByRole('button', {
      name: 'Confirm pay for Alex Morgan',
    })
    await user.click(yes)

    expect(await screen.findByText(/no salary is saved/)).toBeInTheDocument()
    expect(confirm).toHaveBeenLastCalledWith(
      expect.objectContaining({ employees: ['PBP-2001'], accept_warnings: true }),
    )
    expect(yes).not.toBeInTheDocument()
  })

  it('keeps Yes to press again when the backend can’t accept it', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    const confirm = vi.spyOn(api.hr, 'confirmPayroll').mockResolvedValue(
      readPayrollConfirm({
        changed: [],
        skipped: [{ employee_code: 'PBP-2001', reason: 'This month is paid.' }],
      }),
    )
    open(signedIn('hr', HR))

    await user.click(
      await screen.findByRole('button', { name: 'Confirm pay for Alex Morgan' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent('This month is paid.')
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(
      screen.getByRole('button', { name: 'Confirm pay for Alex Morgan' }),
    ).toBeEnabled()
  })

  it('confirms people ticked on another page too, and keeps the unsaved ones ticked', async () => {
    const user = userEvent.setup()
    const BEA = {
      ...ROW,
      employee: { user_id: 'u-2', employee_code: 'PBP-2002', full_name: 'Bea Khan' },
    }
    const pageOf = (row: object, page: number) =>
      payrollResponseSchema.parse({
        period: PERIOD,
        settings: { currency: 'GBP' },
        items: [row],
        totals: {},
        page,
        page_size: 1,
        total: 2,
        total_pages: 2,
      })
    vi.spyOn(api.hr, 'payroll').mockImplementation(async (params) =>
      params.page === 2 ? pageOf(BEA, 2) : pageOf(ROW, 1),
    )
    const confirm = vi.spyOn(api.hr, 'confirmPayroll').mockResolvedValue(
      readPayrollConfirm({
        message: 'Pay confirmed.',
        changed: ['PBP-2001'],
        skipped: [
          {
            employee_code: 'PBP-2002',
            full_name: 'Bea Khan',
            reason: 'This month is paid.',
          },
        ],
      }),
    )
    open(signedIn('hr', HR))

    await user.click(await screen.findByRole('checkbox', { name: 'Select Alex Morgan' }))
    await user.click(screen.getByRole('button', { name: 'Page 2' }))
    await user.click(await screen.findByRole('checkbox', { name: 'Select Bea Khan' }))
    expect(screen.getByText('2 selected')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Yes, confirm (2)' }))

    expect(confirm).toHaveBeenCalledWith({
      month: '2026-11',
      employees: ['PBP-2001', 'PBP-2002'],
      status: 'confirmed',
    })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bea Khan: This month is paid.',
    )
    // Both stay ticked: Alex, now confirmed, for Mark as paid; Bea, not saved, to try again.
    expect(screen.getByText('2 selected')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Select Bea Khan' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Yes, confirm (1)' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Mark as paid (1)' })).toBeEnabled()
  })

  it('keeps what the first request saved when accepting the warnings fails', async () => {
    const user = userEvent.setup()
    const plain = (code: string, name: string, id: string) => ({
      employee: { user_id: id, employee_code: code, full_name: name },
      pay: ROW.pay,
      can_confirm: true,
    })
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(
      payrollResponseSchema.parse({
        period: PERIOD,
        settings: { currency: 'GBP' },
        items: [
          plain('PBP-2001', 'Alex Morgan', 'u-1'),
          plain('PBP-2002', 'Bea Khan', 'u-2'),
        ],
        totals: {},
        page: 1,
        page_size: 50,
        total: 2,
        total_pages: 1,
      }),
    )
    const confirm = vi
      .spyOn(api.hr, 'confirmPayroll')
      .mockResolvedValueOnce(
        readPayrollConfirm({
          message: 'Pay confirmed.',
          changed: ['PBP-2001'],
          skipped: [
            {
              employee_code: 'PBP-2002',
              full_name: 'Bea Khan',
              reason: 'A check-out is missing.',
              can_accept: true,
            },
          ],
        }),
      )
      .mockRejectedValueOnce(new ApiError('The server is busy.', {}))
    open(signedIn('hr', HR))

    await user.click(
      await screen.findByRole('checkbox', { name: 'Select every employee on this page' }),
    )
    await user.click(screen.getByRole('button', { name: 'Yes, confirm (2)' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Saved for 1 of 2.')
    expect(screen.getByRole('alert')).toHaveTextContent('The server is busy.')
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(confirm).toHaveBeenLastCalledWith(
      expect.objectContaining({ employees: ['PBP-2002'], accept_warnings: true }),
    )
    // Alex was saved by the first request and stays confirmed; Bea can be tried again.
    expect(
      screen.queryByRole('button', { name: 'Confirm pay for Alex Morgan' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm pay for Bea Khan' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Yes, confirm (1)' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Mark as paid (1)' })).toBeEnabled()
  })

  it('never sends a person twice while their confirmation is on its way', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(
      answer({ employee: ROW.employee, pay: ROW.pay, can_confirm: true }),
    )
    const confirm = vi
      .spyOn(api.hr, 'confirmPayroll')
      .mockReturnValue(new Promise(() => {}))
    open(signedIn('hr', HR))

    await user.click(await screen.findByRole('checkbox', { name: 'Select Alex Morgan' }))
    await user.click(screen.getByRole('button', { name: 'Confirm pay for Alex Morgan' }))
    // Already on its way: the bulk button counts nobody.
    expect(screen.getByRole('button', { name: 'Yes, confirm (0)' })).toBeDisabled()
    expect(confirm).toHaveBeenCalledTimes(1)
  })

  it('keeps the ticks when the list is sorted', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    open(signedIn('hr', HR))

    await user.click(await screen.findByRole('checkbox', { name: 'Select Alex Morgan' }))
    await user.click(screen.getByRole('button', { name: /^Employee code/ }))
    expect(await screen.findByText('1 selected')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Select Alex Morgan' })).toBeChecked()
  })

  it('offers no confirming or paying while the month is still running', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(
      payrollResponseSchema.parse({
        ...answer(ROW),
        period: { ...PERIOD, label: 'December 2026', is_current: true },
        settings: {},
        totals: {},
        items: [ROW],
      }),
    )
    const confirm = vi.spyOn(api.hr, 'confirmPayroll')
    open(signedIn('hr', HR))

    await user.click(await screen.findByRole('checkbox', { name: 'Select Alex Morgan' }))
    expect(
      screen.getByText('Pay can be confirmed once December 2026 is over.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /^Yes, confirm/ }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /^Mark as paid/ }),
    ).not.toBeInTheDocument()
    expect(confirm).not.toHaveBeenCalled()
  })

  it('keeps accepted warnings on screen; a plain success line goes by itself', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      vi.spyOn(api.hr, 'payroll').mockResolvedValue(
        answer({ employee: ROW.employee, pay: ROW.pay, can_confirm: true }),
      )
      vi.spyOn(api.hr, 'confirmPayroll').mockResolvedValue(
        readPayrollConfirm({
          message: 'Pay confirmed.',
          warnings: ['Alex Morgan: a check-out is missing on 3 Nov.'],
        }),
      )
      open(signedIn('hr', HR))

      await user.click(
        await screen.findByRole('button', { name: 'Confirm pay for Alex Morgan' }),
      )
      const line = await screen.findByText(/a check-out is missing on 3 Nov/)
      act(() => {
        vi.advanceTimersByTime(20_000)
      })
      expect(line).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Dismiss message' }))
      expect(line).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps a problem on screen until it is dismissed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
      vi.spyOn(api.hr, 'confirmPayroll').mockResolvedValue(
        readPayrollConfirm({
          changed: [],
          skipped: [{ employee_code: 'PBP-2001', reason: 'This month is paid.' }],
        }),
      )
      open(signedIn('hr', HR))

      await user.click(
        await screen.findByRole('button', { name: 'Confirm pay for Alex Morgan' }),
      )
      const alert = await screen.findByRole('alert')
      act(() => {
        vi.advanceTimersByTime(20_000)
      })
      expect(alert).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Dismiss message' }))
      expect(alert).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('shows the confirmation label, and offers nothing to press unless allowed', async () => {
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(
      answer({
        ...ROW,
        confirmation: { status: 'not_confirmed', label: 'Not confirmed yet' },
      }),
    )
    open(signedIn('hr', HR))

    expect(await screen.findByText('Not confirmed yet')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Confirm pay for Alex Morgan' }),
    ).not.toBeInTheDocument()
  })

  it('leaves the pay columns out of the running month for a manager only', async () => {
    const running = (is_current: boolean) =>
      payrollResponseSchema.parse({
        ...answer(ROW),
        period: { ...PERIOD, is_current },
        settings: {},
        totals: {},
        items: [ROW],
      })
    const headings = [/total pay/i, /^payment$/i, /^confirmation$/i]
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(running(true))
    const manager = open(signedIn('hr', HR))
    await screen.findByRole('link', { name: 'Alex Morgan' })
    for (const name of headings)
      expect(screen.queryByRole('columnheader', { name })).not.toBeInTheDocument()
    manager.unmount()

    open(signedIn('finance', FINANCE))
    await screen.findByRole('link', { name: 'Alex Morgan' })
    expect(screen.getByRole('columnheader', { name: /total pay/i })).toBeInTheDocument()
  })

  it('gives Finance everyone this month, and only confirmed unpaid pay otherwise', () => {
    const now = new Date('2026-12-16T12:00:00Z')
    const shown = (anchor: string) =>
      viewOnlyFilters({ ...DEFAULT_PAYROLL_FILTERS, anchor }, now)
    for (const anchor of ['', '2026-12'])
      expect(shown(anchor)).toMatchObject({ confirmation: '', payment: '' })
    expect(shown('2026-11')).toMatchObject({
      confirmation: 'confirmed',
      payment: 'pending',
    })
  })

  it('gives Finance the figures and the download, and nothing that changes pay', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(
      answer({ ...ROW, confirmation: 'confirmed', confirmed_by: 'Grace Lin' }),
    )
    const download = vi
      .spyOn(api.hr, 'exportPayroll')
      .mockReturnValue(new Promise(() => {}))
    open(signedIn('finance', FINANCE))

    expect(await screen.findByText('Grace Lin')).toBeInTheDocument()
    expect(screen.getByText('£1,819.74')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Rules/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit payslip/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: 'Select Alex Morgan' }))
    // Ticking a row must not open the employee.
    expect(
      screen.queryByRole('tablist', { name: 'Payroll views' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Yes, confirm' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Export selected (1)' }))
    // No question first.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    expect(download.mock.calls[0]?.[0]).toMatchObject({ employees: 'PBP-2001' })
  })

  const slip = (stage: string, status = 'pending') =>
    payslipResponseSchema.parse({
      payslip: { month: '2026-11', stage, status, pay: {} },
    })
  const toPayslip = async (user: ReturnType<typeof userEvent.setup>) =>
    user.click(await screen.findByRole('tab', { name: 'Payslip' }))

  it('confirms pay on an employee’s page only for a month, never for a week', async () => {
    const user = userEvent.setup()
    const WEEK = {
      kind: 'week',
      label: '30 Nov – 6 Dec 2026',
      date_from: '2026-11-30',
      date_to: '2026-12-06',
    }
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    vi.spyOn(api.hr, 'salaryRecord').mockResolvedValue(readSalaryRecord({}))
    vi.spyOn(api.hr, 'employeePayroll').mockImplementation(async (_ref, params) =>
      employeePayrollResponseSchema.parse({
        period: params.period === 'week' ? WEEK : PERIOD,
        settings: {},
        row: ROW,
        days: [],
      }),
    )
    const confirm = vi
      .spyOn(api.hr, 'confirmPayroll')
      .mockResolvedValue(readPayrollConfirm({ message: 'Pay confirmed.' }))

    const week = open(signedIn('hr', HR), '/hrms/payroll/u-1?period=week&week=2026-11-30')
    await toPayslip(user)
    expect(await screen.findByText(/Choose a month/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument()
    week.unmount()

    vi.spyOn(api.hr, 'payslip').mockResolvedValue(slip('to_confirm'))
    open(signedIn('hr', HR), '/hrms/payroll/u-1?period=month&month=2026-11')
    await toPayslip(user)
    await user.click(await screen.findByRole('button', { name: 'Confirm' }))
    await user.click(screen.getByRole('button', { name: 'Yes, confirm' }))
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ month: '2026-11', employees: ['PBP-2001'] }),
    )
  })

  it('offers no Confirm on an employee’s page while the month is running', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payslip').mockResolvedValue(slip('to_confirm'))
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    vi.spyOn(api.hr, 'salaryRecord').mockResolvedValue(readSalaryRecord({}))
    vi.spyOn(api.hr, 'employeePayroll').mockResolvedValue(
      employeePayrollResponseSchema.parse({
        period: { ...PERIOD, label: 'December 2026', is_current: true },
        settings: {},
        row: ROW,
        days: [],
      }),
    )
    open(signedIn('hr', HR), '/hrms/payroll/u-1?period=month&month=2026-12')

    await toPayslip(user)
    expect(
      await screen.findByText('Pay can be confirmed once December 2026 is over.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument()
  })

  it('does not offer Set salary when the saved salary could not be read', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    const salary = vi
      .spyOn(api.hr, 'salaryRecord')
      .mockRejectedValueOnce(new ApiError('The records service is down.', {}))
      .mockResolvedValue(readSalaryRecord({}))
    vi.spyOn(api.hr, 'employeePayroll').mockResolvedValue(
      employeePayrollResponseSchema.parse({
        period: PERIOD,
        settings: {},
        row: ROW,
        days: [],
      }),
    )
    open(signedIn('hr', HR), '/hrms/payroll/u-1?period=month&month=2026-11')

    expect(
      await screen.findByText(/The saved salary could not be read/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Set salary' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: 'Set salary' })).toBeInTheDocument()
    expect(salary).toHaveBeenCalledTimes(2)
  })

  describe('Mark as paid on an employee’s page', () => {
    const employeePage = (row: object) => {
      vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
      vi.spyOn(api.hr, 'salaryRecord').mockResolvedValue(readSalaryRecord({}))
      vi.spyOn(api.hr, 'employeePayroll').mockResolvedValue(
        employeePayrollResponseSchema.parse({
          period: PERIOD,
          settings: {},
          row: { ...ROW, ...row },
          days: [],
        }),
      )
      open(signedIn('hr', HR), '/hrms/payroll/u-1?period=month&month=2026-11')
    }
    const CONFIRMED = {
      confirmation: { status: 'confirmed', label: 'Confirmed', can_undo: true },
      can_confirm: false,
      can_undo: true,
    }

    it('appears once the pay is confirmed, and pays this employee for the month', async () => {
      const user = userEvent.setup()
      const pay = vi
        .spyOn(api.hr, 'payPayslips')
        .mockResolvedValue({ message: 'Marked as paid.' })
      vi.spyOn(api.hr, 'payslip').mockResolvedValue(slip('ready'))
      employeePage({
        ...CONFIRMED,
        payment: { status: 'pending', label: 'Payment pending' },
      })
      await toPayslip(user)

      await user.click(await screen.findByRole('button', { name: 'Mark as paid' }))
      expect(
        screen.getByRole('button', { name: 'Set to Not confirmed' }),
      ).toBeInTheDocument()
      const dialog = screen.getByRole('dialog', { name: 'Mark as paid' })
      await user.click(within(dialog).getByRole('button', { name: 'Mark as paid' }))
      await user.click(within(dialog).getByRole('button', { name: 'Yes, mark as paid' }))
      expect(pay).toHaveBeenCalledWith(
        expect.objectContaining({ month: '2026-11', employees: ['PBP-2001'] }),
      )
      expect(await screen.findByText('Marked as paid.')).toBeInTheDocument()
    })

    it('is not offered before the pay is confirmed', async () => {
      const user = userEvent.setup()
      vi.spyOn(api.hr, 'payslip').mockResolvedValue(slip('to_confirm'))
      employeePage({})
      await toPayslip(user)
      expect(await screen.findByRole('button', { name: 'Confirm' })).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Mark as paid' }),
      ).not.toBeInTheDocument()
    })

    it('is switched off once paid, and says why on hover', async () => {
      const user = userEvent.setup()
      const pay = vi.spyOn(api.hr, 'payPayslips')
      vi.spyOn(api.hr, 'payslip').mockResolvedValue(slip('paid', 'paid'))
      employeePage({ ...CONFIRMED, payment: { status: 'paid', label: 'Paid' } })
      await toPayslip(user)
      expect(
        await screen.findByRole('button', { name: 'Set to Not confirmed' }),
      ).toBeInTheDocument()
      const reason =
        'Already marked as paid for November 2026. To change it, reopen the month first.'
      const markPaid = screen.getByRole('button', { name: 'Mark as paid' })
      expect(markPaid).toHaveAttribute('aria-disabled', 'true')
      expect(markPaid).toHaveAccessibleDescription(reason)

      // Pressing it opens nothing and sends nothing.
      await user.click(markPaid)
      expect(
        screen.queryByRole('dialog', { name: 'Mark as paid' }),
      ).not.toBeInTheDocument()
      expect(pay).not.toHaveBeenCalled()
    })
  })

  describe('Mark as paid when the rows carry no payment status', () => {
    const CONFIRMED_ROW = {
      ...ROW,
      confirmation: { status: 'confirmed', label: 'Confirmed', can_undo: true },
      can_confirm: false,
      can_undo: true,
    }

    it('is not offered again on the list after paying', async () => {
      const user = userEvent.setup()
      vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(CONFIRMED_ROW))
      const pay = vi
        .spyOn(api.hr, 'payPayslips')
        .mockResolvedValue({ message: 'Marked as paid.' })
      open(signedIn('hr', HR))

      const tick = await screen.findByRole('checkbox', { name: 'Select Alex Morgan' })
      await user.click(tick)
      await user.click(screen.getByRole('button', { name: 'Mark as paid (1)' }))
      const dialog = screen.getByRole('dialog', { name: 'Mark as paid' })
      // One person: named in the window.
      expect(dialog).toHaveTextContent('Alex Morgan')
      await user.click(within(dialog).getByRole('button', { name: 'Mark as paid' }))
      await user.click(within(dialog).getByRole('button', { name: 'Yes, mark as paid' }))
      expect(await screen.findByText('Marked as paid.')).toBeInTheDocument()
      expect(pay).toHaveBeenCalledTimes(1)

      // Ticked again: already paid, so there is nobody to pay, and the button says so.
      await user.click(screen.getByRole('checkbox', { name: 'Select Alex Morgan' }))
      const off = screen.getByRole('button', { name: 'Mark as paid (0)' })
      expect(off).toHaveAttribute('aria-disabled', 'true')
      expect(off).toHaveAccessibleDescription('Already marked as paid for November 2026.')
    })

    it('is not offered again on the employee’s page, until the month is reopened', async () => {
      const user = userEvent.setup()
      vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
      vi.spyOn(api.hr, 'salaryRecord').mockResolvedValue(readSalaryRecord({}))
      vi.spyOn(api.hr, 'employeePayroll').mockResolvedValue(
        employeePayrollResponseSchema.parse({
          period: PERIOD,
          settings: {},
          row: CONFIRMED_ROW,
          days: [],
        }),
      )
      let paid = false
      vi.spyOn(api.hr, 'payPayslips').mockImplementation(async () => {
        paid = true
        return { message: 'Marked as paid.' }
      })
      vi.spyOn(api.hr, 'payslip').mockImplementation(async () =>
        paid ? slip('paid', 'paid') : slip('ready'),
      )
      const reopen = vi
        .spyOn(api.hr, 'reopenPayslip')
        .mockResolvedValue({ message: 'Month reopened.' })
      open(signedIn('hr', HR), '/hrms/payroll/u-1?period=month&month=2026-11')

      await toPayslip(user)
      await user.click(await screen.findByRole('button', { name: 'Mark as paid' }))
      let dialog = screen.getByRole('dialog', { name: 'Mark as paid' })
      await user.click(within(dialog).getByRole('button', { name: 'Mark as paid' }))
      await user.click(within(dialog).getByRole('button', { name: 'Yes, mark as paid' }))
      expect(await screen.findByText('Marked as paid.')).toBeInTheDocument()
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Mark as paid' })).toHaveAttribute(
          'aria-disabled',
          'true',
        ),
      )

      await user.click(await screen.findByRole('button', { name: 'Reopen month' }))
      dialog = screen.getByRole('dialog', { name: 'Reopen month' })
      await user.type(within(dialog).getByLabelText('Reason (required)'), 'Wrong bank')
      await user.click(within(dialog).getByRole('button', { name: 'Reopen month' }))
      await user.click(within(dialog).getByRole('button', { name: 'Yes, reopen' }))
      expect(reopen).toHaveBeenCalledWith(
        expect.objectContaining({ month: '2026-11', employee: 'PBP-2001' }),
      )
    })
  })

  it('shows only the daily details to Finance on an employee’s page', async () => {
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    vi.spyOn(api.hr, 'employeePayroll').mockResolvedValue(
      employeePayrollResponseSchema.parse({
        period: PERIOD,
        settings: {},
        row: ROW,
        days: [],
      }),
    )
    open(signedIn('finance', FINANCE), '/hrms/payroll/u-1')

    const views = await screen.findByRole('tablist', { name: 'Payroll views' })
    expect(within(views).getAllByRole('tab')).toHaveLength(1)
    expect(await screen.findByText('Not confirmed')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Change salary' }),
    ).not.toBeInTheDocument()
    const page = within(screen.getByRole('article'))
    expect(page.getByRole('button', { name: 'Download CSV' })).toBeInTheDocument()
  })
})

describe('HR on their own payroll record', () => {
  it('cannot set or raise their own salary, but can for someone else', async () => {
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    vi.spyOn(api.hr, 'salaryRecord').mockResolvedValue(readSalaryRecord({}))
    const store = signedIn('hr', HR)
    const id = String(store.getState().auth.session?.user.id)
    const page = vi.spyOn(api.hr, 'employeePayroll').mockResolvedValue(
      employeePayrollResponseSchema.parse({
        period: PERIOD,
        settings: {},
        row: { ...ROW, employee: { ...ROW.employee, user_id: id } },
        days: [],
      }),
    )
    const own = open(store, `/hrms/payroll/${id}?period=month&month=2026-11`)
    expect(await screen.findByText('Salary Information')).toBeInTheDocument()
    await screen.findByRole('button', { name: 'Download CSV' })
    await waitFor(() => expect(page).toHaveBeenCalled())
    expect(
      screen.queryByRole('button', { name: /Set salary|Give increment/ }),
    ).not.toBeInTheDocument()
    own.unmount()

    page.mockResolvedValue(
      employeePayrollResponseSchema.parse({
        period: PERIOD,
        settings: {},
        row: ROW,
        days: [],
      }),
    )
    open(signedIn('hr', HR), '/hrms/payroll/u-1?period=month&month=2026-11')
    expect(await screen.findByRole('button', { name: 'Set salary' })).toBeInTheDocument()
  })
})

describe('figures the backend left out', () => {
  // No hours in words or minutes, no pay, no salary and no note: every number field shows 0.
  const BARE = { employee: ROW.employee, confirmation: ROW.confirmation }

  it('shows 0 in the list and its figure cards', async () => {
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(BARE))
    open(signedIn('hr', HR))

    const row = await screen.findByRole('row', { name: /Alex Morgan/ })
    expect(within(row).getByText('0 / 0 / 0')).toBeInTheDocument()
    expect(within(row).getAllByText('0h 00m')).toHaveLength(2)
    // The salary and the total pay.
    expect(within(row).getAllByText('£0.00')).toHaveLength(2)
    // The Worked and Overtime cards, and the Total pay card.
    expect(screen.getAllByText('0h 00m')).toHaveLength(4)
    expect(screen.getAllByText('£0.00')).toHaveLength(3)
  })

  it('shows the leave days in red only when some were taken', async () => {
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(
      answer({
        ...BARE,
        working_days: 21,
        present_days: 4,
        paid_leave_days: 1,
        unpaid_leave_days: 1.5,
      }),
    )
    open(signedIn('hr', HR))

    const row = await screen.findByRole('row', { name: /Alex Morgan/ })
    const cells = within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
    expect(cells).toContain('21 / 4 / 2.5')
    expect(within(row).getByTitle('2.5 leave days')).toHaveClass('text-danger')
  })

  it('leaves a 0 for leave in the usual colour', async () => {
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(BARE))
    open(signedIn('hr', HR))

    const row = await screen.findByRole('row', { name: /Alex Morgan/ })
    expect(within(row).queryByTitle(/leave day/)).not.toBeInTheDocument()
  })

  it('shows 0 on an employee’s days, past and still to come', async () => {
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(BARE))
    vi.spyOn(api.hr, 'salaryRecord').mockResolvedValue(readSalaryRecord({}))
    vi.spyOn(api.hr, 'employeePayroll').mockResolvedValue(
      employeePayrollResponseSchema.parse({
        period: PERIOD,
        settings: { currency: 'GBP' },
        row: BARE,
        days: [
          { date: '2026-11-02', weekday: 'Mon', status: 'absent', label: 'Absent' },
          { date: '2026-11-30', weekday: 'Mon', status: null },
        ],
      }),
    )
    open(signedIn('hr', HR), '/hrms/payroll/u-1?period=month&month=2026-11')

    for (const day of [/02 Nov 2026/, /30 Nov 2026/]) {
      const row = await screen.findByRole('row', { name: day })
      // Worked and overtime; what the day earned and had deducted.
      expect(within(row).getAllByText('0h 00m')).toHaveLength(2)
      expect(within(row).getAllByText('£0.00')).toHaveLength(2)
    }
    // The salary card: the label's row holds £0.00, not a dash.
    const card = screen.getByText('Salary Information').closest('section')!
    const salary = within(card).getByText('Salary', { exact: true }).closest('div')!
    expect(within(salary).getByText('£0.00')).toBeInTheDocument()
  })
})

describe('the Give increment button', () => {
  const page = (record: object) => {
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    vi.spyOn(api.hr, 'salaryRecord').mockResolvedValue(readSalaryRecord(record))
    vi.spyOn(api.hr, 'employeePayroll').mockResolvedValue(
      employeePayrollResponseSchema.parse({
        period: PERIOD,
        settings: { currency: 'GBP' },
        row: ROW,
        days: [],
      }),
    )
    return open(signedIn('hr', HR), '/hrms/payroll/u-1?period=month&month=2026-11')
  }

  it('opens the increment window from the employee’s saved salary', async () => {
    const user = userEvent.setup()
    page({ employee: { salary: 30000, salary_type: 'annual' } })

    const button = await screen.findByRole('button', { name: 'Give increment' })
    // On once the saved salary has been read.
    await waitFor(() => expect(button).toBeEnabled())
    // The one way to change pay here: there is no pencil any more.
    expect(
      screen.queryByRole('button', { name: 'Change salary' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Set salary' })).not.toBeInTheDocument()
    await user.click(button)
    const dialog = screen.getByRole('dialog', { name: 'Salary increment' })
    expect(within(dialog).getByText('Alex Morgan')).toBeInTheDocument()
    const current = within(dialog).getByRole('region', { name: 'Current salary' })
    expect(current).toHaveTextContent('£30,000.00')
    expect(current).toHaveTextContent('a year')
  })

  it('offers Set salary instead when no salary is saved', async () => {
    const user = userEvent.setup()
    page({})
    const button = await screen.findByRole('button', { name: 'Set salary' })
    expect(
      screen.queryByRole('button', { name: 'Give increment' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText('No salary is saved yet. Set one to give increments later.'),
    ).toBeInTheDocument()

    await user.click(button)
    const dialog = screen.getByRole('dialog', { name: 'Set salary' })
    expect(within(dialog).getByLabelText('Pay type')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Salary or rate')).toBeInTheDocument()
  })

  it('is not there for Finance', async () => {
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    vi.spyOn(api.hr, 'employeePayroll').mockResolvedValue(
      employeePayrollResponseSchema.parse({
        period: PERIOD,
        settings: {},
        row: ROW,
        days: [],
      }),
    )
    open(signedIn('finance', FINANCE), '/hrms/payroll/u-1')
    await screen.findByRole('tablist', { name: 'Payroll views' })
    expect(
      screen.queryByRole('button', { name: 'Give increment' }),
    ).not.toBeInTheDocument()
  })
})
