import { describe, expect, it } from 'vitest'
import { readPayrollConfirm } from '../../../lib/api/payroll.ts'
import { notSaved } from './confirmation.ts'

const codes = ['A1', 'B2', 'C3']

describe('who a confirmation did not save', () => {
  it('is nobody when nothing was skipped', () => {
    expect(notSaved(readPayrollConfirm({ message: 'Pay confirmed.' }), codes)).toEqual({
      unsaved: [],
      acceptable: [],
    })
  })

  it('is everyone when the answer was blocked as a whole', () => {
    const answer = readPayrollConfirm({ needs_confirmation: true })
    expect(notSaved(answer, codes)).toEqual({ unsaved: codes, acceptable: codes })
  })

  it('names the skipped, and only those the backend would take with warnings accepted', () => {
    const answer = readPayrollConfirm({
      changed: ['A1'],
      skipped: [
        { employee_code: 'B2', reason: 'A check-out is missing.', can_accept: true },
        { employee_code: 'C3', reason: 'This month is paid.' },
      ],
    })
    expect(notSaved(answer, codes)).toEqual({
      unsaved: ['B2', 'C3'],
      acceptable: ['B2'],
    })
  })

  it('reads a skip that names nobody as everyone, unless one person was sent', () => {
    const anonymous = readPayrollConfirm({
      skipped: [{ reason: 'Something is missing.', can_accept: true }],
    })
    expect(notSaved(anonymous, codes)).toEqual({ unsaved: codes, acceptable: [] })
    expect(notSaved(anonymous, ['A1'])).toEqual({ unsaved: ['A1'], acceptable: ['A1'] })
  })
})
