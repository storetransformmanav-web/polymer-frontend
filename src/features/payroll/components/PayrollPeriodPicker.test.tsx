import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PayrollPeriodPicker } from './PayrollPeriodPicker.tsx'

function setup(kind: 'month' | 'week', dateFrom: string, dateTo: string) {
  const onApply = vi.fn()
  render(
    <PayrollPeriodPicker
      kind={kind}
      label="The period"
      dateFrom={dateFrom}
      dateTo={dateTo}
      onApply={onApply}
    />,
  )
  return { onApply, user: userEvent.setup() }
}

describe('PayrollPeriodPicker', () => {
  it('sends the clicked date itself as the week, with no Apply button', async () => {
    const { onApply, user } = setup('week', '2026-12-14', '2026-12-20')
    await user.click(screen.getByRole('button', { name: 'Payroll period' }))
    expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Thursday.*10 December 2026/ }))
    expect(onApply).toHaveBeenCalledExactlyOnceWith({
      period: 'week',
      anchor: '2026-12-10',
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('highlights the week the backend answered with', async () => {
    const { user } = setup('week', '2026-12-10', '2026-12-16')
    await user.click(screen.getByRole('button', { name: 'Payroll period' }))
    const pressed = (day: number) =>
      screen
        .getByRole('button', { name: new RegExp(`day.* ${day} December 2026`) })
        .getAttribute('aria-pressed')
    expect([pressed(9), pressed(10), pressed(16), pressed(17)]).toEqual([
      'false',
      'true',
      'true',
      'false',
    ])
  })

  it('moves seven days from the start of the week shown', async () => {
    const { onApply, user } = setup('week', '2026-12-31', '2027-01-06')
    await user.click(screen.getByRole('button', { name: 'Next week' }))
    await user.click(screen.getByRole('button', { name: 'Previous week' }))
    expect(onApply.mock.calls).toEqual([
      [{ period: 'week', anchor: '2027-01-07' }],
      [{ period: 'week', anchor: '2026-12-24' }],
    ])
  })

  it('shows the current week as soon as the Week tab is chosen', async () => {
    const { onApply, user } = setup('month', '2026-12-01', '2026-12-31')
    expect(screen.queryByRole('button', { name: 'Next week' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Payroll period' }))
    await user.click(screen.getByRole('tab', { name: 'week' }))
    expect(onApply).toHaveBeenCalledExactlyOnceWith({ period: 'week', anchor: '' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
