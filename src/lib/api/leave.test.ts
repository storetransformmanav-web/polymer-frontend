import { describe, expect, it } from 'vitest'
import { readLeaveTypeSettings, readMyLeave } from './leave.ts'

describe('readMyLeave allowance fields', () => {
  it('reads the entitlement, bank holidays, days a week and note without rounding', () => {
    const me = readMyLeave({
      year: 2027,
      balances: [
        {
          code: 'annual',
          name: 'Annual Leave',
          days_per_year: 16.4,
          taken: 0,
          pending: 0,
          remaining: 16.4,
          entitlement: 22.4,
          bank_holidays: 6,
          days_per_week: 4,
          allowance_note:
            '5.6 weeks × 4 working days a week = 22.4 days − 6 bank holidays = 16.4 days to book',
        },
        { code: 'sick', name: 'Sick', days_per_year: null },
      ],
    })
    expect(me.balances[0]).toMatchObject({
      daysPerYear: 16.4,
      entitlement: 22.4,
      bankHolidays: 6,
      daysPerWeek: 4,
    })
    expect(me.balances[0].allowanceNote).toContain('16.4 days to book')
    expect(me.balances[1]).toMatchObject({ entitlement: null, allowanceNote: '' })
  })
})

describe('readLeaveTypeSettings', () => {
  it('reads allowance_rule and keeps a null yearly allowance as null', () => {
    const rows = readLeaveTypeSettings({
      leave_types: [
        {
          code: 'annual',
          name: 'Annual Leave',
          paid: true,
          days_per_year: 28,
          allowance_rule: '28 days is the full-time figure.',
        },
        { code: 'ML', name: 'Maternity Leave', paid: true, days_per_year: null },
        {
          code: 'PL',
          name: 'Paternity Leave',
          paid: true,
          days_per_year: null,
          allowance_rule: '',
        },
      ],
    })
    expect(rows.map((r) => r.code)).toEqual(['annual', 'ML', 'PL'])
    expect(rows[0]).toMatchObject({
      daysPerYear: 28,
      allowanceRule: '28 days is the full-time figure.',
    })
    expect(rows[1]).toMatchObject({ daysPerYear: null, allowanceRule: '' })
  })

  it('accepts a bare list and drops rows with no code', () => {
    expect(
      readLeaveTypeSettings([{ code: 'x', name: 'X' }, { name: 'no code' }]),
    ).toHaveLength(1)
    expect(readLeaveTypeSettings(null)).toEqual([])
  })
})
