import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../../lib/api/endpoints.ts'
import { payrollResponseSchema } from '../../../lib/api/payroll.ts'
import { payslipResponseSchema } from '../../../lib/api/payslips.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { buildPayslipBody, startPayslipDraft } from '../utils/payslipDraft.ts'
import { PayslipPanel } from './PayslipPanel.tsx'

const row = payrollResponseSchema.parse({
  period: {},
  settings: {},
  items: [{ employee: { employee_code: 'PBP-2001', full_name: 'Alex Morgan' } }],
  totals: {},
}).items[0]!

const slip = (payslip: object) =>
  payslipResponseSchema.parse({ payslip: { month: '2026-11', ...payslip } })

const open = (payslip: object) => {
  vi.spyOn(api.hr, 'payslip').mockResolvedValue(slip(payslip))
  renderWithProviders(
    <PayslipPanel
      row={row}
      month="2026-11"
      monthLabel="November 2026"
      currency="GBP"
      onNotice={() => {}}
    />,
  )
}

const button = (name: string) => screen.queryByRole('button', { name })

afterEach(() => vi.restoreAllMocks())

describe('a payslip follows its stage', () => {
  it('shows only the salary and the problem while there is just a salary', async () => {
    open({
      stage: 'salary_only',
      salary_text: '£2,000.00 a month',
      problem: 'The month has not ended.',
      pay: null,
    })
    expect(await screen.findByText('£2,000.00 a month')).toBeInTheDocument()
    expect(screen.getByText('The month has not ended.')).toBeInTheDocument()
    for (const name of ['Confirm', 'Edit amounts', 'Download PDF', 'Mark as paid'])
      expect(button(name)).not.toBeInTheDocument()
  })

  it('offers Confirm when the month is waiting for it', async () => {
    const user = userEvent.setup()
    open({ stage: 'to_confirm', problem: 'Confirm this month first.', pay: null })
    await user.click(await screen.findByRole('button', { name: 'Confirm' }))
    expect(screen.getByRole('button', { name: 'Yes, confirm' })).toBeInTheDocument()
    expect(button('Download PDF')).not.toBeInTheDocument()
  })

  it('offers Edit, PDF and Mark as paid when ready, with the year so far', async () => {
    open({
      stage: 'ready',
      status: 'pending',
      pay: { employer_ni: 120, year_to_date: { gross_pay: 4000 } },
    })
    expect(
      await screen.findByRole('button', { name: 'Edit amounts' }),
    ).toBeInTheDocument()
    expect(button('Preview PDF')).toBeInTheDocument()
    expect(button('Download PDF')).toBeInTheDocument()
    expect(button('Mark as paid')).toBeInTheDocument()
    expect(screen.getByText('£120.00')).toBeInTheDocument()
    expect(screen.getByText('£4,000.00')).toBeInTheDocument()
  })

  it('offers only the PDF and Reopen once paid', async () => {
    open({ stage: 'paid', status: 'paid', pay: {} })
    expect(
      await screen.findByRole('button', { name: 'Reopen month' }),
    ).toBeInTheDocument()
    expect(button('Download PDF')).toBeInTheDocument()
    expect(button('Edit amounts')).not.toBeInTheDocument()
    expect(button('Mark as paid')).not.toBeInTheDocument()
  })
})

describe('the payslip amounts', () => {
  const payslip = slip({
    amounts: { income_tax: 100, opening: { gross_pay: null, income_tax: 50 } },
  }).payslip

  it('sends an emptied box as null and never an absence or student loan', () => {
    const start = startPayslipDraft(payslip)
    expect(start.amounts).toEqual({
      income_tax: '100',
      national_insurance: '',
      pension: '',
    })
    const body = buildPayslipBody(start, {
      ...start,
      amounts: { ...start.amounts, income_tax: '' },
    })
    expect(body).toEqual({ income_tax: null })
  })

  it('sends the totals since April only when one changed', () => {
    const start = startPayslipDraft(payslip)
    const body = buildPayslipBody(start, {
      ...start,
      opening: { ...start.opening, gross_pay: '1200' },
    })
    expect(body).toEqual({ opening: { gross_pay: 1200, income_tax: 50 } })
  })
})
