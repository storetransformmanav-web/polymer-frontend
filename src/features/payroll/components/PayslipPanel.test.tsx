import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { ApiError } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { payrollResponseSchema } from '../../../lib/api/payroll.ts'
import { payslipResponseSchema } from '../../../lib/api/payslips.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { buildPayslipBody, startPayslipDraft } from '../utils/payslipDraft.ts'
import { PayslipDialog } from './PayslipDialog.tsx'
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

  it('previews the PDF fitted to the width, with no thumbnails, in a large window', async () => {
    const user = userEvent.setup()
    const { createObjectURL, revokeObjectURL } = URL
    const revoke = vi.fn()
    URL.createObjectURL = vi.fn(() => 'blob:payslip')
    URL.revokeObjectURL = revoke
    onTestFinished(() => {
      URL.createObjectURL = createObjectURL
      URL.revokeObjectURL = revokeObjectURL
    })
    const pdf = vi.spyOn(api.hr, 'payslipPdf').mockResolvedValue({
      blob: new Blob(['%PDF-1.7'], { type: 'application/pdf' }),
      filename: 'payslip.pdf',
    })
    open({ stage: 'ready', status: 'pending', pay: {} })

    await user.click(await screen.findByRole('button', { name: 'Preview PDF' }))
    expect(pdf).toHaveBeenCalledWith('PBP-2001', '2026-11', true)
    const frame = await screen.findByTitle('Payslip PDF for Alex Morgan, November 2026')
    expect(frame).toHaveAttribute(
      'src',
      'blob:payslip#view=FitH&navpanes=0&pagemode=none',
    )
    const dialog = screen.getByRole('dialog', {
      name: 'Payslip preview · November 2026',
    })
    expect(dialog).toHaveClass('h-[94svh]')

    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(revoke).toHaveBeenCalledWith('blob:payslip')
  })

  it('closes the preview from the ✕ at its top too', async () => {
    const user = userEvent.setup()
    const { createObjectURL, revokeObjectURL } = URL
    URL.createObjectURL = vi.fn(() => 'blob:payslip')
    URL.revokeObjectURL = vi.fn()
    onTestFinished(() => {
      URL.createObjectURL = createObjectURL
      URL.revokeObjectURL = revokeObjectURL
    })
    vi.spyOn(api.hr, 'payslipPdf').mockResolvedValue({
      blob: new Blob(['%PDF-1.7'], { type: 'application/pdf' }),
      filename: 'payslip.pdf',
    })
    open({ stage: 'ready', status: 'pending', pay: {} })

    await user.click(await screen.findByRole('button', { name: 'Preview PDF' }))
    await user.click(
      await screen.findByRole('button', {
        name: 'Close Payslip preview · November 2026',
      }),
    )
    expect(
      screen.queryByRole('dialog', { name: 'Payslip preview · November 2026' }),
    ).not.toBeInTheDocument()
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

/** The panel with a button that moves it to the next month, as the period picker does. */
function NextMonth() {
  const [month, setMonth] = useState('2026-11')
  return (
    <>
      <button type="button" onClick={() => setMonth('2026-12')}>
        Next month
      </button>
      <PayslipPanel
        row={row}
        month={month}
        monthLabel={month}
        currency="GBP"
        onNotice={() => {}}
      />
    </>
  )
}

describe('changing the month', () => {
  it('never shows the previous month’s payslip, or its buttons, while the next loads', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payslip').mockImplementation((_ref, month) =>
      month === '2026-11'
        ? Promise.resolve(
            slip({
              stage: 'ready',
              status: 'pending',
              month_label: 'November 2026',
              pay: {},
            }),
          )
        : new Promise(() => {}),
    )
    renderWithProviders(<NextMonth />)
    expect(
      await screen.findByRole('button', { name: 'Mark as paid' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next month' }))

    // December is still loading: nothing of November's can be pressed for it.
    expect(button('Mark as paid')).not.toBeInTheDocument()
    expect(button('Edit amounts')).not.toBeInTheDocument()
    expect(button('Download PDF')).not.toBeInTheDocument()
    expect(screen.queryByText('November 2026')).not.toBeInTheDocument()
  })
})

describe('editing a payslip', () => {
  const openEditor = () =>
    renderWithProviders(
      <PayslipDialog
        row={row}
        month="2026-11"
        monthLabel="November 2026"
        currency="GBP"
        onClose={() => {}}
        onDone={() => {}}
      />,
    )

  it('offers no form while the saved payslip can’t be read, then the saved lines', async () => {
    const user = userEvent.setup()
    const read = vi
      .spyOn(api.hr, 'payslip')
      .mockRejectedValueOnce(new ApiError('The server is busy.', { status: 503 }))
      .mockResolvedValue(
        slip({
          stage: 'ready',
          amounts: { other_payments: [{ label: 'Bonus', amount: 50 }] },
        }),
      )
    openEditor()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The saved payslip could not be read',
    )
    // Without the saved lines, a new line would have replaced them.
    expect(button('Save payslip')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: 'Other payments' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByDisplayValue('Bonus')).toBeInTheDocument()
    expect(read).toHaveBeenCalledTimes(2)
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
