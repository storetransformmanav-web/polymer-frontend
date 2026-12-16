import { describe, expect, it } from 'vitest'
import { needsAttention } from './missing.ts'

const TODAY = '2026-12-16'

describe('needsAttention', () => {
  it('marks a past day that is incomplete or has no check out', () => {
    expect(needsAttention('2026-12-15', { status: 'incomplete' }, TODAY)).toBe(true)
    expect(
      needsAttention(
        '2026-12-15',
        { check_in_time: '09:00', check_out_time: null },
        TODAY,
      ),
    ).toBe(true)
  })

  it('never marks today, a finished day, or a check out the answer leaves out', () => {
    expect(needsAttention(TODAY, { status: 'incomplete' }, TODAY)).toBe(false)
    expect(
      needsAttention(
        '2026-12-15',
        { check_in_time: '09:00', check_out_time: '17:00' },
        TODAY,
      ),
    ).toBe(false)
    expect(needsAttention('2026-12-15', { check_in_time: '09:00' }, TODAY)).toBe(false)
  })
})
