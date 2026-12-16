import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NAV_ENTRIES, isNavGroup } from '../../../app/router/navigation.ts'
import { googleSignIn } from '../../../app/store/authSlice.ts'
import { createAppStore } from '../../../app/store/store.ts'
import { visibleNavEntries } from '../../../hooks/useAccess.ts'
import { api, type AuthUser } from '../../../lib/api/endpoints.ts'
import {
  employeePayrollResponseSchema,
  payrollResponseSchema,
  readPayrollConfirm,
} from '../../../lib/api/payroll.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { PayrollPage } from './PayrollPage.tsx'

const ROW = {
  employee: { user_id: 'u-1', employee_code: 'PBP-2001', full_name: 'Alex Morgan' },
  pay: { total_pay: 2120, total_pay_text: '£2,120.00', net_pay: '1819.74' },
  confirmation: 'not_confirmed',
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
  it('shows it to a role granted payroll view, not to one without', () => {
    expect(paths('finance', FINANCE)).toContain('/hrms/payroll')
    expect(paths('finance', FINANCE)).not.toContain('/hrms/settings')
    expect(paths('driver')).not.toContain('/hrms/payroll')
    expect(paths('admin')).toContain('/hrms/payroll')
    expect(paths('hr', { payroll: { view: false } })).not.toContain('/hrms/payroll')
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
    await user.click(screen.getByRole('button', { name: 'Confirm' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(confirm).toHaveBeenCalledWith({
      employees: ['PBP-2001'],
      status: 'confirmed',
      period: 'month',
      month: '2026-11',
    })
    expect(await screen.findByText('Pay confirmed.')).toBeInTheDocument()
    expect(screen.queryByText('1 selected')).not.toBeInTheDocument()
  })

  it('keeps the toggle on after saving, even when the rows carry no status', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(
      answer({ employee: ROW.employee, pay: ROW.pay }),
    )
    const confirm = vi
      .spyOn(api.hr, 'confirmPayroll')
      .mockResolvedValue(readPayrollConfirm({ message: 'Pay confirmed.' }))
    open(signedIn('hr', HR))

    const toggle = await screen.findByRole('switch', {
      name: 'Pay confirmed for Alex Morgan',
    })
    expect(toggle).not.toBeChecked()
    await user.click(toggle)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ employees: ['PBP-2001'], status: 'confirmed' }),
    )
    expect(await screen.findByText('Pay confirmed.')).toBeInTheDocument()
    expect(toggle).toBeChecked()
  })

  it('turns the toggle back with the warning, and confirms anyway only when asked', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(answer(ROW))
    const confirm = vi
      .spyOn(api.hr, 'confirmPayroll')
      .mockResolvedValueOnce(
        readPayrollConfirm({
          needs_confirmation: true,
          warnings: ['A check-out is missing.'],
        }),
      )
      .mockResolvedValue(readPayrollConfirm({ message: 'Pay confirmed.' }))
    open(signedIn('admin', HR))

    const toggle = await screen.findByRole('switch', {
      name: 'Pay confirmed for Alex Morgan',
    })
    await user.click(toggle)
    expect(await screen.findByText('A check-out is missing.')).toBeInTheDocument()
    expect(toggle).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Confirm anyway' }))

    expect(confirm).toHaveBeenLastCalledWith(
      expect.objectContaining({ accept_warnings: true }),
    )
  })

  it('treats a skipped employee as not saved, and offers to confirm anyway', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payroll').mockResolvedValue(
      answer({
        ...ROW,
        confirmation: { status: 'not_confirmed', can_confirm: true, can_undo: false },
      }),
    )
    const confirm = vi
      .spyOn(api.hr, 'confirmPayroll')
      .mockResolvedValueOnce(
        readPayrollConfirm({
          message: 'November 2026: nobody confirmed, 1 skipped',
          changed: [],
          skipped: [
            {
              employee_code: 'PBP-2001',
              full_name: 'Alex Morgan',
              reason: 'Please check first: the total pay is £0.00.',
              can_accept: true,
            },
          ],
        }),
      )
      .mockResolvedValue(readPayrollConfirm({ message: 'Pay confirmed.' }))
    open(signedIn('hr', HR))

    const toggle = await screen.findByRole('switch', {
      name: 'Pay confirmed for Alex Morgan',
    })
    await user.click(toggle)
    expect(await screen.findByRole('alert')).toHaveTextContent('the total pay is £0.00')
    expect(toggle).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Confirm anyway' }))

    expect(confirm).toHaveBeenLastCalledWith(
      expect.objectContaining({ employees: ['PBP-2001'], accept_warnings: true }),
    )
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
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Download selected (1)' }))
    expect(download).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Yes, download' }))

    expect(download.mock.calls[0]?.[0]).toMatchObject({ employees: 'PBP-2001' })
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
