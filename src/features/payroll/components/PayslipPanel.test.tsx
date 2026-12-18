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

  it('offers the PDF and Reopen once paid, and Mark as paid only switched off', async () => {
    open({
      stage: 'paid',
      status: 'paid',
      paid_on: '2026-11-28',
      paid_by: 'Grace Lin',
      pay: {},
    })
    expect(
      await screen.findByRole('button', { name: 'Reopen month' }),
    ).toBeInTheDocument()
    expect(button('Download PDF')).toBeInTheDocument()
    expect(button('Edit amounts')).not.toBeInTheDocument()
    const markPaid = button('Mark as paid')
    expect(markPaid).toHaveAttribute('aria-disabled', 'true')
    expect(markPaid).toHaveAccessibleDescription(
      /^Already marked as paid for November 2026 on .+ by Grace Lin\. To change it, reopen the month first\.$/,
    )
  })
})

const READY_PAY = {
  tax_code: '1257L',
  ni_number: 'AB123456C',
  ni_category: 'A',
  payments: [
    { key: 'salary', label: 'Salary', detail: '£36,000.00 a year ÷ 12', amount: 3000 },
  ],
  deductions: [{ key: 'income_tax', label: 'Income tax (PAYE)', amount: 377 }],
  gross_pay: 3000,
  total_deductions: 377,
  net_pay: 2623,
  employer_ni: 377.52,
  year_to_date: {
    taxable_gross_pay: 2933.81,
    income_tax: 377,
    tax_year: '2026-27',
    complete: false,
    since: 'November 2026',
  },
}

describe('the payslip reads top to bottom', () => {
  it('shows gross pay − deductions = net pay first', async () => {
    open({ stage: 'ready', status: 'pending', pay: READY_PAY })
    const sum = await screen.findByRole('group', {
      name: 'How the net pay is worked out',
    })
    expect(sum).toHaveTextContent('Gross pay£3,000.00Before anything is taken off')
    expect(sum).toHaveTextContent('Deductions£377.00')
    expect(sum).toHaveTextContent('Net pay£2,623.00What Alex takes home')
  })

  it('opens Payments and Deductions, and folds the rest with a summary', async () => {
    const user = userEvent.setup()
    open({ stage: 'ready', status: 'pending', pay: READY_PAY })

    const section = async (name: string) =>
      (await screen.findByRole('region', { name })).querySelector('button')!
    expect(await section('Payments')).toHaveAttribute('aria-expanded', 'true')
    expect(await section('Deductions')).toHaveAttribute('aria-expanded', 'true')
    expect(
      within(screen.getByRole('region', { name: 'Payments' })).getByText(
        '£36,000.00 a year ÷ 12',
      ),
    ).toBeInTheDocument()

    const tax = await section('Tax and National Insurance')
    expect(tax).toHaveAttribute('aria-expanded', 'false')
    expect(tax).toHaveTextContent('Tax code 1257L · NI A')
    await user.click(tax)
    expect(tax).toHaveAttribute('aria-expanded', 'true')

    const employer = await section('Employer costs')
    expect(employer).toHaveTextContent("not taken from Alex's pay")
    expect(employer).toHaveTextContent('Employer NI £377.52')
  })

  it('lists the backend’s notes together, two to a row, each once', async () => {
    open({
      stage: 'ready',
      status: 'pending',
      problem: 'Missing in the payroll settings: office PAYE reference.',
      warnings: [
        'Missing in the payroll settings: office PAYE reference.',
        '£142.86 is taken off for absent or unpaid days. Please check the attendance.',
      ],
      pay: READY_PAY,
    })
    const notes = await screen.findByRole('list', { name: 'Notes on this payslip' })
    expect(notes).toHaveClass('md:grid-cols-2')
    expect(
      within(notes)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Missing in the payroll settings: office PAYE reference.',
      '£142.86 is taken off for absent or unpaid days. Please check the attendance.',
    ])
  })

  it('says in words what the year-to-date totals cover', async () => {
    open({ stage: 'ready', status: 'pending', pay: READY_PAY })
    const year = await screen.findByRole('region', { name: 'Year to date' })
    expect(year).toHaveTextContent(
      'Totals for the 2026-27 tax year, counted from November 2026',
    )
    expect(year).toHaveTextContent(
      "These totals start in November 2026, so they don't cover the whole tax year.",
    )
    expect(within(year).getByText('Income tax')).toBeInTheDocument()
    expect(within(year).getByText('£2,933.81')).toBeInTheDocument()
    // The facts are a sentence, not rows.
    expect(within(year).queryByText('Complete')).not.toBeInTheDocument()
    expect(within(year).queryByText('Tax year')).not.toBeInTheDocument()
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

describe('payslip safety', () => {
  it('offers no Confirm or Mark as paid while the month is still running', async () => {
    const show = (payslip: object) => {
      vi.spyOn(api.hr, 'payslip').mockResolvedValue(slip(payslip))
      return renderWithProviders(
        <PayslipPanel
          row={row}
          month="2026-11"
          monthLabel="November 2026"
          currency="GBP"
          monthRunning
          onNotice={() => {}}
        />,
      )
    }
    const ready = show({ stage: 'ready', status: 'pending', pay: {} })
    expect(
      await screen.findByRole('button', { name: 'Edit amounts' }),
    ).toBeInTheDocument()
    expect(button('Mark as paid')).not.toBeInTheDocument()
    ready.unmount()

    show({ stage: 'to_confirm', problem: 'Waiting for confirmation.' })
    expect(await screen.findByText('Waiting for confirmation.')).toBeInTheDocument()
    expect(button('Confirm')).not.toBeInTheDocument()
  })

  it('shows nothing to press when the server sends another month’s payslip', async () => {
    open({ month: '2026-10', month_label: 'October 2026', stage: 'ready', pay: {} })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The server sent the payslip for October 2026, not November 2026',
    )
    expect(button('Edit amounts')).not.toBeInTheDocument()
    expect(button('Mark as paid')).not.toBeInTheDocument()
    expect(button('Download PDF')).not.toBeInTheDocument()
  })

  it('shows each extra line’s problem beside it, and saves nothing', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'payslip').mockResolvedValue(slip({ stage: 'ready' }))
    const save = vi.spyOn(api.hr, 'savePayslip')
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
    const payments = await screen.findByRole('region', { name: 'Other payments' })
    await user.click(within(payments).getByRole('button', { name: 'Add' }))
    await user.type(
      within(payments).getByRole('textbox', { name: 'Other payments: amount 1' }),
      '0',
    )
    await user.click(screen.getByRole('button', { name: 'Save payslip' }))

    expect(
      within(payments).getByRole('textbox', { name: 'Other payments: name 1' }),
    ).toHaveAttribute('aria-invalid', 'true')
    expect(
      within(payments).getByText('Give this line a name, e.g. Bonus.'),
    ).toBeInTheDocument()
    expect(within(payments).getByText('Enter an amount above 0.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Yes, update' })).not.toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
  })

  it('opens the form only once the saved payslip has been read again', async () => {
    let answer: (value: ReturnType<typeof slip>) => void = () => {}
    vi.spyOn(api.hr, 'payslip').mockReturnValue(
      new Promise((resolve) => {
        answer = resolve
      }),
    )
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
    expect(button('Save payslip')).not.toBeInTheDocument()
    answer(
      slip({
        stage: 'ready',
        amounts: { other_payments: [{ label: 'Bonus', amount: 50 }] },
      }),
    )
    expect(await screen.findByDisplayValue('Bonus')).toBeInTheDocument()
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
