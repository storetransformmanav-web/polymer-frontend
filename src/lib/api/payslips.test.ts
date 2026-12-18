import { describe, expect, it } from 'vitest'
import { payrollResponseSchema } from './payroll.ts'
import {
  payslipResponseSchema,
  payslipYearResponseSchema,
  readPayslipMessage,
  readPayslipSave,
} from './payslips.ts'

describe('reading a payslip', () => {
  it('reads money sent as text, and drops a line it cannot read instead of failing', () => {
    const answer = payslipResponseSchema.parse({
      payslip: {
        month: '2026-11',
        pay: {
          net_pay: '1819.74',
          payments: [{ label: 'Salary', amount: '2000.00' }, 'not a line'],
        },
        amounts: { income_tax: '120.5' },
      },
    })
    expect(answer.payslip?.pay?.net_pay).toBe(1819.74)
    expect(answer.payslip?.amounts?.income_tax).toBe(120.5)
    expect(answer.payslip?.pay?.payments).toHaveLength(1)
  })

  it('still reads the payslip when its pay block is of another shape', () => {
    const answer = payslipResponseSchema.parse({
      payslip: { month: '2026-11', stage: 'ready', pay: 'n/a' },
    })
    expect(answer.payslip?.stage).toBe('ready')
    expect(answer.payslip?.pay).toBeNull()
  })

  it('keeps the saved extra lines exactly, since the editor sends them back', () => {
    const answer = payslipResponseSchema.parse({
      payslip: {
        month: '2026-11',
        amounts: { other_payments: [{ label: 'Bonus', amount: '50.25' }] },
      },
    })
    expect(answer.payslip?.amounts?.other_payments).toEqual([
      { label: 'Bonus', amount: 50.25 },
    ])
    // A line that can't be read must not be dropped silently: it would be lost on the next save.
    expect(
      payslipResponseSchema.safeParse({
        payslip: { amounts: { other_payments: [{ label: 'Bonus', amount: 'lots' }] } },
      }).success,
    ).toBe(false)
  })

  it('reads a year whose months are partly unreadable', () => {
    const year = payslipYearResponseSchema.parse({
      year: '2026',
      items: [{ month: '2026-11', net_pay: '1819.74' }, null],
    })
    expect(year.year).toBe(2026)
    expect(year.items).toHaveLength(1)
    expect(year.items[0]?.net_pay).toBe(1819.74)
  })
})

describe('the answers of a payslip write', () => {
  it('never turns a saved change into an error', () => {
    expect(readPayslipSave({ message: 'Saved.', payslip: 42 })).toEqual({
      message: 'Saved.',
      payslip: null,
    })
    expect(readPayslipSave('')).toEqual({ message: '', payslip: null })
    expect(readPayslipMessage({ result: { message: 'Marked as paid.' } })).toEqual({
      message: 'Marked as paid.',
    })
    expect(readPayslipMessage(null)).toEqual({ message: '' })
  })
})

describe('reading the payroll list', () => {
  it('fills in missing parts instead of failing', () => {
    const list = payrollResponseSchema.parse({
      period: 'November',
      totals: null,
      items: [{ employee: { employee_code: 'PBP-2001' }, pay: 'none' }],
    })
    expect(list.items).toHaveLength(1)
    expect(list.settings.ready).toBe(true)
    expect(list.items[0]?.pay).toBeNull()
    expect(list.totals.employees).toBe(0)
    expect(list.period.label).toBe('')
  })
})
