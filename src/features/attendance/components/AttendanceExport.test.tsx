import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../../lib/api/endpoints.ts'
import { AttendanceExport } from './AttendanceExport.tsx'

afterEach(() => vi.restoreAllMocks())

describe('AttendanceExport', () => {
  it('asks for the format, then exports with the grid’s filters and no paging', async () => {
    const user = userEvent.setup()
    const send = vi
      .spyOn(api.hr, 'exportMonthlyAttendance')
      .mockRejectedValue(new Error('no'))
    render(
      <AttendanceExport
        params={{
          month: '2026-12',
          search: 'alex',
          role: 'office',
          sort: 'name',
          order: 'asc',
          page: 2,
          page_size: 20,
        }}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Export' }))
    expect(send).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Export (with colours)' }))

    expect(send.mock.calls[0]?.[0]).toEqual({
      month: '2026-12',
      search: 'alex',
      role: 'office',
      sort: 'name',
      order: 'asc',
      format: 'xlsx',
    })
  })
})
