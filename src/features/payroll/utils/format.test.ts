import { describe, expect, it } from 'vitest'
import { withoutColumn } from './format.ts'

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
