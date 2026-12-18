import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { readSalaryRecord } from '../../../lib/api/salary.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { SalaryIncrementDialog } from './SalaryIncrementDialog.tsx'

afterEach(() => vi.restoreAllMocks())

function show(overrides: Partial<Parameters<typeof SalaryIncrementDialog>[0]> = {}) {
  const done = vi.fn()
  const close = vi.fn()
  renderWithProviders(
    <SalaryIncrementDialog
      employeeRef="PBP-2001"
      who="Alex Morgan"
      payType="annual"
      currentSalary={30000}
      onClose={close}
      onDone={done}
      {...overrides}
    />,
  )
  return { done, close }
}

const chooseMonth = async (user: ReturnType<typeof userEvent.setup>) => {
  const month = screen.getByLabelText<HTMLSelectElement>('Starts from')
  // Next month (the first option is "Choose a month", the second this month).
  const chosen = month.options[2].value
  await user.selectOptions(month, chosen)
  return { chosen, label: month.options[2].text }
}

describe('giving a salary increment', () => {
  it('shows the new salary as the percentage is typed or picked', async () => {
    const user = userEvent.setup()
    show()

    const current = screen.getByRole('region', { name: 'Current salary' })
    expect(current).toHaveTextContent('£30,000.00')
    expect(current).toHaveTextContent('a year')
    const preview = screen.getByRole('region', { name: 'New salary' })
    expect(preview).toHaveTextContent('Choose the increase below to see the new salary.')

    await user.type(screen.getByLabelText('Increase by percentage'), '5')
    expect(preview).toHaveTextContent('£31,500.00')
    expect(preview).toHaveTextContent('+£1,500.00 (+5%)')

    await user.click(screen.getByRole('button', { name: '+10%' }))
    expect(screen.getByRole('button', { name: '+10%' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(preview).toHaveTextContent('£33,000.00')
  })

  it('offers quick amounts sized for the pay type', async () => {
    const user = userEvent.setup()
    show()

    await user.click(screen.getByLabelText('Amount (£)'))
    const picks = within(screen.getByRole('group', { name: 'Quick picks' }))
    expect(picks.getAllByRole('button').map((button) => button.textContent)).toEqual([
      '+£500',
      '+£1,000',
      '+£2,000',
      '+£5,000',
    ])
    await user.click(picks.getByRole('button', { name: '+£2,000' }))
    expect(screen.getByLabelText('Increase by amount')).toHaveValue('2000')
    expect(screen.getByRole('region', { name: 'New salary' })).toHaveTextContent(
      '£32,000.00',
    )
  })

  it('says what is missing when Review increment is pressed too soon', async () => {
    const user = userEvent.setup()
    show()

    await user.click(screen.getByRole('button', { name: 'Review increment' }))
    expect(screen.getByText('Enter how much to raise the salary by.')).toBeInTheDocument()
    expect(
      screen.getByText('Choose the month the new salary starts.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Yes, give increment' }),
    ).not.toBeInTheDocument()
  })

  it('takes an amount too, and starts the box again when the kind changes', async () => {
    const user = userEvent.setup()
    show({ payType: 'hourly', currentSalary: 12.5 })

    await user.type(screen.getByLabelText('Increase by percentage'), '4')
    await user.click(screen.getByLabelText('Amount (£)'))
    const amount = screen.getByLabelText('Increase by amount')
    expect(amount).toHaveValue('')

    // Letters can't be typed; one decimal point is kept.
    await user.type(amount, '0.7a5.')
    expect(amount).toHaveValue('0.75')
    const preview = screen.getByRole('region', { name: 'New salary' })
    expect(preview).toHaveTextContent('£13.25')
    expect(preview).toHaveTextContent('an hour')
  })

  it('needs a month, then asks, then sends the new salary', async () => {
    const user = userEvent.setup()
    const save = vi
      .spyOn(api.hr, 'saveEmployeeSalary')
      .mockResolvedValue({ message: 'Salary updated.' })
    const { done } = show()

    await user.type(screen.getByLabelText('Increase by percentage'), '5')
    await user.click(screen.getByRole('button', { name: 'Review increment' }))
    expect(
      screen.getByText('Choose the month the new salary starts.'),
    ).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()

    const { chosen, label } = await chooseMonth(user)
    await user.click(screen.getByRole('button', { name: 'Annual review' }))
    expect(screen.getByLabelText('Reason (optional)')).toHaveValue('Annual review')
    await user.click(screen.getByRole('button', { name: 'Review increment' }))

    const dialog = screen.getByRole('dialog', { name: 'Salary increment' })
    expect(dialog).toHaveTextContent('Are you sure you want to update this?')
    expect(dialog).toHaveTextContent('£30,000.00 a year → £31,500.00 a year')
    expect(dialog).toHaveTextContent('+£1,500.00 (+5%)')
    expect(dialog).toHaveTextContent(label)
    expect(save).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Yes, give increment' }))
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith('PBP-2001', {
      salary_type: 'annual',
      salary: 31500,
      salary_from: chosen,
      salary_reason: 'Annual review',
    })
    expect(done).toHaveBeenCalledWith('Salary updated.')
  })

  it('refuses a percentage over 100 before asking', async () => {
    const user = userEvent.setup()
    show()
    await user.type(screen.getByLabelText('Increase by percentage'), '150')
    await chooseMonth(user)
    await user.click(screen.getByRole('button', { name: 'Review increment' }))
    expect(screen.getByText('Enter a percentage of 100 or less.')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Yes, give increment' }),
    ).not.toBeInTheDocument()
  })

  it('keeps the question open with the backend’s message when it refuses', async () => {
    const user = userEvent.setup()
    vi.spyOn(api.hr, 'saveEmployeeSalary').mockRejectedValue(
      new ApiError('A change is already planned for that month.', { status: 422 }),
    )
    const { done } = show()
    await user.type(screen.getByLabelText('Increase by percentage'), '3')
    await chooseMonth(user)
    await user.click(screen.getByRole('button', { name: 'Review increment' }))
    await user.click(screen.getByRole('button', { name: 'Yes, give increment' }))

    expect(
      await screen.findByText('A change is already planned for that month.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Yes, give increment' })).toBeEnabled()
    expect(done).not.toHaveBeenCalled()
  })

  it('says when a salary change is already planned', () => {
    const planned = readSalaryRecord({
      employee: {
        next_salary: { starts_on: '2027-01-01', salary: 32000, salary_type: 'annual' },
      },
    }).next
    show({ planned })
    const dialog = screen.getByRole('dialog', { name: 'Salary increment' })
    expect(within(dialog).getByText('Next salary')).toBeInTheDocument()
    expect(within(dialog).getByText('£32,000.00 a year')).toBeInTheDocument()
    expect(within(dialog).getByText('From 1 Jan 2027')).toBeInTheDocument()
    expect(
      within(dialog).getByText(
        'Already planned. This increment is worked out from the current salary.',
      ),
    ).toBeInTheDocument()
    // Only shown here: the planned salary is deleted from the payroll page's own card.
    expect(
      within(dialog).queryByRole('button', { name: 'Delete' }),
    ).not.toBeInTheDocument()
  })
})
