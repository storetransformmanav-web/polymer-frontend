import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { defaultAttendanceFilters } from '../hooks/useAttendance.ts'
import { currentMonth, monthRange, shiftMonth } from '../utils/month.ts'
import { AttendanceToolbar } from './AttendanceToolbar.tsx'

describe('AttendanceToolbar', () => {
  it('filters by month, as the grid does', async () => {
    const onChange = vi.fn()
    const month = currentMonth()
    render(
      <AttendanceToolbar
        filters={defaultAttendanceFilters(month)}
        month={month}
        hasFilters={false}
        rangeProblem={null}
        onChange={onChange}
        onReset={() => {}}
      />,
    )
    await userEvent.setup().click(screen.getByRole('button', { name: 'Previous month' }))
    expect(onChange).toHaveBeenCalledWith(monthRange(shiftMonth(month, -1)))
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled()
  })
})
