import { describe, expect, it } from 'vitest'
import {
  HOURLY_RATE_MAX,
  SALARY_MAX,
  applyIncrement,
  incrementError,
  monthLabel,
  salaryMax,
  salaryMonths,
  salaryText,
} from './salary.ts'

describe('salary words', () => {
  it('writes a salary with what it is per', () => {
    expect(salaryText(30000, 'annual', 'GBP')).toBe('£30,000.00 a year')
    expect(salaryText(2500, 'monthly', 'GBP')).toBe('£2,500.00 a month')
    expect(salaryText(12.5, 'hourly', 'GBP')).toBe('£12.50 an hour')
    expect(salaryText(null, '', 'GBP')).toBe('£0.00')
  })

  it('names a month from its first day', () => {
    expect(monthLabel('2027-01-01')).toBe('January 2027')
    expect(monthLabel('soon')).toBe('soon')
  })

  it('offers this month and the next 18, never a past month', () => {
    const months = salaryMonths(new Date('2026-12-18T12:00:00Z'))
    expect(months).toHaveLength(19)
    expect(months[0]).toEqual({ value: '2026-12-01', label: 'December 2026' })
    expect(months[1]).toEqual({ value: '2027-01-01', label: 'January 2027' })
    expect(months.at(-1)).toEqual({ value: '2028-06-01', label: 'June 2028' })
  })

  it('goes by the UK month', () => {
    // 23:30 UTC on 30 June is already 00:30 on 1 July in London (summer time).
    expect(salaryMonths(new Date('2027-06-30T23:30:00Z'))[0].value).toBe('2027-07-01')
  })
})

describe('a salary increment', () => {
  it('raises by a percentage, to the penny', () => {
    expect(applyIncrement(30000, 'percent', '5')).toEqual({
      newSalary: 31500,
      difference: 1500,
      percent: 5,
    })
    expect(applyIncrement(12.35, 'percent', '3')).toEqual({
      newSalary: 12.72,
      difference: 0.37,
      percent: 3,
    })
  })

  it('raises by an amount and says what percentage that is', () => {
    expect(applyIncrement(2500, 'amount', '125.5')).toEqual({
      newSalary: 2625.5,
      difference: 125.5,
      percent: 5.02,
    })
  })

  it('has nothing to show until a number above 0 is typed', () => {
    expect(applyIncrement(30000, 'percent', '')).toBeNull()
    expect(applyIncrement(30000, 'percent', '0')).toBeNull()
    expect(applyIncrement(30000, 'amount', '.')).toBeNull()
  })

  it('says why an increment can’t be sent', () => {
    expect(incrementError(30000, 'percent', '')).toBe(
      'Enter how much to raise the salary by.',
    )
    expect(incrementError(30000, 'amount', '0')).toBe('Enter a number above 0.')
    expect(incrementError(30000, 'percent', '150')).toBe(
      'Enter a percentage of 100 or less.',
    )
    expect(incrementError(10, 'percent', '0.01')).toBe(
      'The increase is too small to change the salary.',
    )
    expect(incrementError(99_000_000, 'amount', '2000000')).toBe(
      'The new salary is larger than can be saved.',
    )
    expect(incrementError(30000, 'percent', '5')).toBeNull()
  })
})

describe('the most a salary can be', () => {
  it('caps an hourly rate far lower than a yearly or monthly salary', () => {
    expect(salaryMax('hourly')).toBe(HOURLY_RATE_MAX)
    expect(salaryMax('annual')).toBe(SALARY_MAX)
    expect(salaryMax('monthly')).toBe(SALARY_MAX)
  })

  it('takes only a plain number as an increment', () => {
    for (const typed of ['1e3', '0x10', '-5'])
      expect(incrementError(30000, 'amount', typed)).toBe('Enter a number above 0.')
    expect(applyIncrement(30000, 'amount', '1e3')).toBeNull()
    expect(incrementError(30000, 'amount', '10.555')).toBe(
      'Use at most two decimal places (pence).',
    )
    expect(incrementError(30000, 'percent', '2.5')).toBeNull()
  })
})
