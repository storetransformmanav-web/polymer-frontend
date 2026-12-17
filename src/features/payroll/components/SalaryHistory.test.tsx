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
})
