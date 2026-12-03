import { describe, expect, it } from 'vitest'
import type { MonthCell, MonthDay, MonthRow } from '../../../lib/api/endpoints.ts'
import { cellKind, visibleDays, weekOffLabel } from './month.ts'

const weekOff: MonthCell = {
  date: '2026-12-05',
  day_type: 'week_off',
  status: 'week_off',
  tone: 'off',
  worked_minutes: 0,
  expected_minutes: 0,
  tags: [],
}
const days: MonthDay[] = [
  { date: '2026-12-03', is_today: true, is_future: false },
  { date: '2026-12-05', is_future: true },
]
const row = (cell: MonthCell): MonthRow => ({ employee: {}, days: [cell] })

describe('week off in the monthly grid', () => {
  it('draws a week off from the cell the backend sends', () => {
    expect(cellKind(weekOff)).toBe('week_off')
    expect(weekOffLabel(weekOff)).toBe('Week off')
    expect(weekOffLabel({ ...weekOff, status_label: 'Weekly off' })).toBe('Weekly off')
  })

  it('does not label a worked week off with the attendance status', () => {
    const worked = { ...weekOff, status: 'present', status_label: 'Present' }
    expect(weekOffLabel(worked)).toBe('Week off')
  })

  it('stops at today while coming days say nothing', () => {
    const silent: MonthCell = { date: '2026-12-05', day_type: null, status: null }
    expect(visibleDays(days, [row(silent)])).toEqual([days[0]])
  })

  it('shows the whole month once a coming day is known', () => {
    expect(visibleDays(days, [row(weekOff)])).toEqual(days)
  })
})
