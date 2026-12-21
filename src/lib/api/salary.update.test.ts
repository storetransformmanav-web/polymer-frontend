import { describe, expect, it } from 'vitest'
import { readSalaryRecord } from './salary.ts'

describe('when the employee record was last updated', () => {
  it('is read from the record inside the employee answer', () => {
    const record = readSalaryRecord({
      employee: {
        created_at: '2026-12-15T09:28:09Z',
        employee: { salary: 36000, updated_at: '2026-12-15T09:28:09.384505Z' },
      },
    })
    expect(record.updatedAt).toBe('2026-12-15T09:28:09.384505Z')
    expect(record.updatedBy).toBeNull()
  })
})
