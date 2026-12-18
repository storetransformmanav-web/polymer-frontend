import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { readSalaryRecord } from '../../../lib/api/salary.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { SalaryDialog } from './PayslipDialogs.tsx'
import { NextSalary, SalaryHistory } from './SalaryHistory.tsx'

const record = readSalaryRecord({
  employee: {
    salary: 5000,
    salary_type: 'monthly',
    salary_text: '£5,000.00 a month',
    next_salary: { starts_on: '2027-01-01', salary: 5300, salary_type: 'monthly' },
    salary_history: [
      { starts_on: '2027-01-01', salary_text: '£5,300.00 a month', status: 'planned' },
      { starts_on: null, salary_text: '£5,000.00 a month', status: 'current' },
    ],
  },
})

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(api.hr, 'payslip').mockRejectedValue(new ApiError('No payslip', {}))
})

describe('salary history', () => {
  it('lists the changes, the first one "Since joining"', () => {
    renderWithProviders(<SalaryHistory record={record} error={null} onRetry={() => {}} />)
    expect(screen.getByText('1 Jan 2027')).toBeInTheDocument()
    expect(screen.getByText('Since joining')).toBeInTheDocument()
    expect(screen.getByText('planned')).toBeInTheDocument()
  })

  it('shows £0.00 for a salary the backend sent no amount for', () => {
    const empty = readSalaryRecord({
      employee: {
        next_salary: { starts_on: '2027-01-01', salary: null, salary_type: 'monthly' },
        salary_history: [{ starts_on: null, status: 'current' }],
      },
    })
    renderWithProviders(
      <>
        <SalaryHistory record={empty} error={null} onRetry={() => {}} />
        <NextSalary
          change={empty.next!}
          employeeRef="E1"
          currency="GBP"
          onDone={() => {}}
        />
      </>,
    )
    expect(screen.getByText('£0.00')).toBeInTheDocument()
    expect(screen.getByText(/£0\.00 a month/)).toBeInTheDocument()
    expect(screen.queryByText('—')).not.toBeInTheDocument()
  })

  it('deletes the planned salary only after the question', async () => {
    const remove = vi
      .spyOn(api.hr, 'deleteSalaryChange')
      .mockResolvedValue({ message: 'Removed.' })
    const done = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(
      <NextSalary change={record.next!} employeeRef="E1" currency="GBP" onDone={done} />,
    )
    expect(screen.getByText('£5,300.00 a month')).toBeInTheDocument()
    expect(screen.getByText('From 1 Jan 2027')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(remove).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(remove).toHaveBeenCalledWith('E1', '2027-01-01')
    expect(done).toHaveBeenCalledWith('Removed.')
  })

  it('needs a start month, sends the 1st and shows a refusal as it comes', async () => {
    const save = vi
      .spyOn(api.hr, 'saveEmployeeSalary')
      .mockRejectedValue(new ApiError('The earliest month is May. Use Back pay.', {}))
    const user = userEvent.setup()
    renderWithProviders(
      <SalaryDialog
        employeeRef="E1"
        who="Alex"
        currentType="monthly"
        currentSalary={5000}
        month=""
        onClose={() => {}}
        onDone={() => {}}
      />,
    )
    const amount = screen.getByLabelText('Salary or rate')
    await user.clear(amount)
    await user.type(amount, '5300')
    await user.click(screen.getByRole('button', { name: 'Save salary' }))
    expect(screen.getByText('Choose the month it starts.')).toBeInTheDocument()

    const month = screen.getByLabelText<HTMLSelectElement>('Starts from')
    const chosen = month.options[1].value
    expect(chosen).toMatch(/^\d{4}-\d{2}-01$/)
    await user.selectOptions(month, chosen)
    await user.type(screen.getByLabelText('Reason'), 'Yearly raise')
    await user.click(screen.getByRole('button', { name: 'Save salary' }))
    await user.click(screen.getByRole('button', { name: 'Yes, update' }))

    expect(save).toHaveBeenCalledWith('E1', {
      salary: 5300,
      salary_type: 'monthly',
      salary_from: chosen,
      salary_reason: 'Yearly raise',
    })
    expect(
      await screen.findByText('The earliest month is May. Use Back pay.'),
    ).toBeInTheDocument()
  })

  it('asks for a new amount when the pay type changes, and shows old → new', async () => {
    const save = vi
      .spyOn(api.hr, 'saveEmployeeSalary')
      .mockResolvedValue({ message: 'Salary updated.' })
    const done = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(
      <SalaryDialog
        employeeRef="E1"
        who="Alex"
        currentType="annual"
        currentSalary={30000}
        month=""
        onClose={() => {}}
        onDone={done}
      />,
    )
    const amount = screen.getByLabelText('Salary or rate')
    expect(amount).toHaveValue('30000')

    await user.selectOptions(screen.getByLabelText('Pay type'), 'hourly')
    // The yearly figure is not an hourly rate: the box empties and must be filled in.
    expect(amount).toHaveValue('')
    const month = screen.getByLabelText<HTMLSelectElement>('Starts from')
    const chosen = month.options[1].value
    await user.selectOptions(month, chosen)
    await user.click(screen.getByRole('button', { name: 'Save salary' }))
    expect(
      screen.getByText('Enter the new amount for this pay type.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Yes, update' })).not.toBeInTheDocument()

    await user.type(amount, '15')
    await user.click(screen.getByRole('button', { name: 'Save salary' }))
    expect(screen.getByText('Hourly').closest('li')).toHaveTextContent(
      'Pay type: Annual → Hourly',
    )
    expect(screen.getByText('£15.00 an hour').closest('li')).toHaveTextContent(
      'Salary: £30,000.00 a year → £15.00 an hour',
    )
    await user.click(screen.getByRole('button', { name: 'Yes, update' }))

    expect(save).toHaveBeenCalledWith('E1', {
      salary_type: 'hourly',
      salary: 15,
      salary_from: chosen,
    })
    expect(done).toHaveBeenCalledWith('Salary updated.')
  })

  it('sends the amount under a new pay type even when the digits are the same', async () => {
    const save = vi
      .spyOn(api.hr, 'saveEmployeeSalary')
      .mockResolvedValue({ message: 'Salary updated.' })
    const user = userEvent.setup()
    renderWithProviders(
      <SalaryDialog
        employeeRef="E1"
        who="Alex"
        currentType="monthly"
        currentSalary={2500}
        month=""
        onClose={() => {}}
        onDone={() => {}}
      />,
    )
    await user.selectOptions(screen.getByLabelText('Pay type'), 'annual')
    await user.type(screen.getByLabelText('Salary or rate'), '2500')
    const month = screen.getByLabelText<HTMLSelectElement>('Starts from')
    await user.selectOptions(month, month.options[1].value)
    await user.click(screen.getByRole('button', { name: 'Save salary' }))
    await user.click(screen.getByRole('button', { name: 'Yes, update' }))

    expect(save).toHaveBeenCalledWith(
      'E1',
      expect.objectContaining({ salary_type: 'annual', salary: 2500 }),
    )
  })

  it('checks the amount for the pay type, and starts again when the type changes', async () => {
    const save = vi.spyOn(api.hr, 'saveEmployeeSalary')
    const user = userEvent.setup()
    renderWithProviders(
      <SalaryDialog
        employeeRef="E1"
        who="Alex"
        currentType="annual"
        currentSalary={30000}
        month=""
        onClose={() => {}}
        onDone={() => {}}
      />,
    )
    const amount = screen.getByLabelText('Salary or rate')
    const month = screen.getByLabelText<HTMLSelectElement>('Starts from')
    await user.selectOptions(month, month.options[1].value)
    await user.selectOptions(screen.getByLabelText('Pay type'), 'hourly')
    // A yearly figure is far too much for an hour.
    await user.type(amount, '30000')
    await user.click(screen.getByRole('button', { name: 'Save salary' }))
    expect(screen.getByText('Enter an amount of £1,000.00 or less.')).toBeInTheDocument()
    expect(amount).toHaveAttribute('aria-invalid', 'true')

    // What was typed for the hourly rate is not kept for another pay type.
    await user.selectOptions(screen.getByLabelText('Pay type'), 'monthly')
    expect(amount).toHaveValue('')
    for (const [typed, reason] of [
      ['0', 'Enter an amount above 0.'],
      ['-10', 'Enter the amount without a minus sign.'],
      ['2500.555', 'Use at most two decimal places (pence).'],
      ['2e3', 'Enter numbers only, for example 1250.50.'],
    ]) {
      await user.clear(amount)
      await user.type(amount, typed)
      expect(screen.getByText(reason)).toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: 'Yes, update' })).not.toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
  })

  it('needs a pay type before a first salary can be set, and offers no "Not set" once there is one', async () => {
    const save = vi
      .spyOn(api.hr, 'saveEmployeeSalary')
      .mockResolvedValue({ message: 'Salary saved.' })
    const user = userEvent.setup()
    const { unmount } = renderWithProviders(
      <SalaryDialog
        title="Set salary"
        employeeRef="E1"
        who="Alex"
        currentType="none"
        currentSalary={null}
        month=""
        onClose={() => {}}
        onDone={() => {}}
      />,
    )
    const type = screen.getByLabelText<HTMLSelectElement>('Pay type')
    expect(type.options[0]).toHaveTextContent('Choose a pay type')
    await user.type(screen.getByLabelText('Salary or rate'), '2500')
    await user.click(screen.getByRole('button', { name: 'Save salary' }))
    expect(screen.getByText('Choose the pay type for this amount.')).toBeInTheDocument()

    await user.selectOptions(type, 'monthly')
    await user.type(screen.getByLabelText('Salary or rate'), '2500')
    const month = screen.getByLabelText<HTMLSelectElement>('Starts from')
    await user.selectOptions(month, month.options[1].value)
    await user.click(screen.getByRole('button', { name: 'Save salary' }))
    await user.click(screen.getByRole('button', { name: 'Yes, update' }))
    expect(save).toHaveBeenCalledWith(
      'E1',
      expect.objectContaining({ salary_type: 'monthly', salary: 2500 }),
    )
    unmount()

    renderWithProviders(
      <SalaryDialog
        employeeRef="E1"
        who="Alex"
        currentType="monthly"
        currentSalary={2500}
        month=""
        onClose={() => {}}
        onDone={() => {}}
      />,
    )
    const options = [...screen.getByLabelText<HTMLSelectElement>('Pay type').options]
    expect(options.map((option) => option.value)).not.toContain('')
  })

  it('checks a typed tax code and NI category, and never a saved figure left alone', async () => {
    const save = vi
      .spyOn(api.hr, 'saveEmployeeSalary')
      .mockResolvedValue({ message: 'Saved.' })
    const user = userEvent.setup()
    renderWithProviders(
      <SalaryDialog
        employeeRef="E1"
        who="Alex"
        currentType="monthly"
        currentSalary={0}
        month=""
        onClose={() => {}}
        onDone={() => {}}
      />,
    )
    await user.type(screen.getByLabelText('Tax code'), 'zz9')
    await user.click(screen.getByRole('button', { name: 'Save salary' }))
    expect(
      screen.getByText('Enter a UK tax code, e.g. 1257L, S1257L, BR or K475.'),
    ).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Tax code'))
    await user.type(screen.getByLabelText('Tax code'), '1257l')
    // The saved £0 salary is not checked: only the tax code is being changed.
    await user.click(screen.getByRole('button', { name: 'Save salary' }))
    await user.click(screen.getByRole('button', { name: 'Yes, update' }))
    expect(save).toHaveBeenCalledWith('E1', { tax_code: '1257L' })
  })
})
