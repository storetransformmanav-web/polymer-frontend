import { describe, expect, it } from 'vitest'
import type { AttendanceItem } from '../../../lib/api/endpoints.ts'
import { dayStatus } from './dayStatus.ts'
import { cellKind } from './month.ts'

const workedOnLeave: AttendanceItem = {
  work_date: '2026-12-14',
  day_type: 'working',
  status: 'present',
  status_label: 'Present',
  state: 'completed',
  worked_minutes: 10,
  expected_minutes: 0,
  tags: ['worked_on_leave'],
  leave: { code: 'LWP', name: 'Leave Without Pay', status: 'approved' },
}

describe('the status badge of a day', () => {
  it('matches the monthly grid for hours worked on leave', () => {
    expect(dayStatus(workedOnLeave)).toEqual({ tone: 'violet', label: 'On leave · LWP' })
    const cell = { ...workedOnLeave, date: '2026-12-14', tone: 'good', tags: null }
    expect(cellKind(cell)).toBe('leave')
  })

  it('keeps the backend label of a day of leave with no hours', () => {
    const day = {
      ...workedOnLeave,
      status: 'on_leave',
      status_label: 'On leave · LWP',
      worked_minutes: 0,
      tags: ['on_leave'],
    }
    expect(dayStatus(day)).toEqual({ tone: 'violet', label: 'On leave · LWP' })
  })

  it('is blue while the member is still working', () => {
    expect(dayStatus({ ...workedOnLeave, state: 'working' }).tone).toBe('info')
  })

  it('leaves the status of an ordinary day alone', () => {
    const day = { ...workedOnLeave, leave: null, tags: [], expected_minutes: 420 }
    expect(dayStatus(day)).toEqual({ tone: 'success', label: 'Present' })
  })
})
