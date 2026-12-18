import { describe, expect, it } from 'vitest'
import { hoursText, minutesText, moneyText, withoutColumn } from './format.ts'

describe('withoutColumn', () => {
  it('drops the named column and keeps every other cell as it was', () => {
    const csv =
      '\uFEFFDate,Note,Deduction\r\n2026-12-01,"Absent, no Check In",-7\r\n2026-12-02,,"a ""b"""\r\n'
    expect(withoutColumn(csv, 'Note')).toBe(
      'Date,Deduction\r\n2026-12-01,-7\r\n2026-12-02,"a ""b"""',
    )
  })

  it('leaves a file without that column untouched', () => {
    expect(withoutColumn('Date,Day\r\n', 'Note')).toBe('Date,Day\r\n')
  })
})

describe('a figure the backend left out is 0', () => {
  it('shows money as £0.00 when there is none', () => {
    expect(moneyText(undefined, 'GBP')).toBe('£0.00')
    expect(moneyText(null, 'GBP')).toBe('£0.00')
    expect(moneyText('  ', 'GBP')).toBe('£0.00')
    expect(moneyText(12.5, 'GBP')).toBe('£12.50')
    expect(moneyText('7', 'GBP')).toBe('£7.00')
    expect(moneyText('Paid leave', 'GBP')).toBe('Paid leave')
  })

  it("shows hours in the backend's words, else from its minutes, else 0h 00m", () => {
    expect(hoursText('7h 30m', 0)).toBe('7h 30m')
    expect(hoursText('', 450)).toBe('7h 30m')
    expect(hoursText(null, 0)).toBe('0h 00m')
    expect(minutesText(0)).toBe('0h 00m')
  })
})
