import { describe, expect, it } from 'vitest'
import { payslipResponseSchema } from '../../../lib/api/payslips.ts'
import {
  PAYSLIP_NOTE_MAX,
  buildPayslipBody,
  hasPayslipErrors,
  startPayslipDraft,
  validatePayslipDraft,
  type PayslipDraft,
} from './payslipDraft.ts'

const saved = payslipResponseSchema.parse({
  payslip: {
    month: '2026-11',
    amounts: {
      income_tax: 120.5,
      note: 'Back pay for October',
      other_payments: [{ label: 'Bonus', amount: 50 }],
      other_deductions: [{ label: 'Uniform', amount: 12 }],
    },
  },
}).payslip

const empty = (changes: Partial<PayslipDraft> = {}): PayslipDraft => ({
  ...startPayslipDraft(null),
  ...changes,
})

describe('checking the payslip amounts', () => {
  it('accepts empty boxes: the backend works those amounts out', () => {
    const errors = validatePayslipDraft(empty())
    expect(hasPayslipErrors(errors)).toBe(false)
  })

  it('refuses a negative, unreadable or too large amount, each with its own reason', () => {
    const errors = validatePayslipDraft(
      empty({
        amounts: { income_tax: '-1', national_insurance: 'abc', pension: '100000001' },
      }),
    )
    expect(errors.amounts).toEqual({
      income_tax: 'Enter the amount without a minus sign.',
      national_insurance: 'Enter numbers only, for example 1250.50.',
      pension: 'Enter an amount of £100,000,000.00 or less.',
    })
    expect(hasPayslipErrors(errors)).toBe(true)
    expect(
      validatePayslipDraft(
        empty({ amounts: { income_tax: '12.345', national_insurance: '', pension: '' } }),
      ).amounts,
    ).toEqual({ income_tax: 'Use at most two decimal places (pence).' })
  })

  it('takes a typed £ and thousands commas, but not 1e3 or hex', () => {
    const errors = validatePayslipDraft(
      empty({
        amounts: { income_tax: '£1,250.50', national_insurance: '1e3', pension: '0x10' },
      }),
    )
    expect(errors.amounts).toEqual({
      national_insurance: 'Enter numbers only, for example 1250.50.',
      pension: 'Enter numbers only, for example 1250.50.',
    })
  })

  it('needs a name and an amount above 0 on every extra line, and skips a blank one', () => {
    const check = (otherPayments: PayslipDraft['otherPayments']) =>
      validatePayslipDraft(empty({ otherPayments }))
    expect(check([{ label: '', amount: '' }]).lines).toBeNull()
    expect(hasPayslipErrors(check([{ label: '', amount: '' }]))).toBe(false)

    const unnamed = check([{ label: '', amount: '10' }])
    expect(unnamed.lines).toBe(
      'Other payments, line 1: Give this line a name, e.g. Bonus.',
    )
    expect(unnamed.payments).toEqual([{ label: 'Give this line a name, e.g. Bonus.' }])

    expect(check([{ label: 'Bonus', amount: '' }]).payments).toEqual([
      { amount: 'Enter the amount for this line.' },
    ])
    expect(check([{ label: 'Bonus', amount: '-5' }]).payments).toEqual([
      { amount: 'Enter the amount without a minus sign.' },
    ])
    expect(check([{ label: 'Bonus', amount: '0' }]).payments).toEqual([
      { amount: 'Enter an amount above 0.' },
    ])
    // Each line keeps its own problem; the first one is named in the summary.
    const second = check([
      { label: 'Bonus', amount: '50' },
      { label: 'x'.repeat(101), amount: '5' },
    ])
    expect(second.payments).toEqual([{}, { label: 'Keep the name to 100 characters.' }])
    expect(second.lines).toBe('Other payments, line 2: Keep the name to 100 characters.')

    expect(
      validatePayslipDraft(empty({ otherDeductions: [{ label: '', amount: '3' }] }))
        .lines,
    ).toBe('Other deductions, line 1: Give this line a name, e.g. Bonus.')
  })

  it('refuses a note over the limit and a bad total since April', () => {
    const errors = validatePayslipDraft(
      empty({ note: 'x'.repeat(PAYSLIP_NOTE_MAX + 1), opening: { gross_pay: 'lots' } }),
    )
    expect(errors.note).toBe(`Keep the note to ${PAYSLIP_NOTE_MAX} characters.`)
    expect(errors.opening).toBe(
      'Totals since April: Enter numbers only, for example 1250.50.',
    )
  })

  it('checks only what was changed, so a saved value never blocks another save', () => {
    const start = empty({
      amounts: { income_tax: '-3', national_insurance: '', pension: '' },
      otherPayments: [{ label: '', amount: '5' }],
    })
    // Opened like this from the backend, the note changed: nothing else is checked.
    const errors = validatePayslipDraft({ ...start, note: 'Paid late' }, start)
    expect(hasPayslipErrors(errors)).toBe(false)
    // The amount itself changed: now it is checked.
    const changed = validatePayslipDraft(
      { ...start, amounts: { ...start.amounts, income_tax: '-4' } },
      start,
    )
    expect(changed.amounts).toEqual({
      income_tax: 'Enter the amount without a minus sign.',
    })
  })
})

describe('what a payslip save sends', () => {
  it('opens with what HR saved', () => {
    const start = startPayslipDraft(saved)
    expect(start.amounts.income_tax).toBe('120.5')
    expect(start.note).toBe('Back pay for October')
    expect(start.otherPayments).toEqual([{ label: 'Bonus', amount: '50' }])
    expect(start.otherDeductions).toEqual([{ label: 'Uniform', amount: '12' }])
  })

  it('sends nothing when nothing changed', () => {
    const start = startPayslipDraft(saved)
    expect(buildPayslipBody(start, start)).toEqual({})
  })

  it('sends a list only once it is touched, and then the whole list', () => {
    const start = startPayslipDraft(saved)
    const body = buildPayslipBody(start, {
      ...start,
      otherPayments: [
        ...start.otherPayments,
        { label: '  Overtime top-up ', amount: '20.25' },
        { label: '', amount: '' },
      ],
      paymentsTouched: true,
    })
    // The saved Bonus is sent again with the new line; the deductions are left alone.
    expect(body).toEqual({
      other_payments: [
        { label: 'Bonus', amount: 50 },
        { label: 'Overtime top-up', amount: 20.25 },
      ],
    })
  })

  it('sends an emptied list as empty, which clears it', () => {
    const start = startPayslipDraft(saved)
    const body = buildPayslipBody(start, {
      ...start,
      otherDeductions: [],
      deductionsTouched: true,
    })
    expect(body).toEqual({ other_deductions: [] })
  })

  it('sends an emptied note as null and a typed one trimmed', () => {
    const start = startPayslipDraft(saved)
    expect(buildPayslipBody(start, { ...start, note: '   ' })).toEqual({ note: null })
    expect(buildPayslipBody(start, { ...start, note: ' Paid in two parts ' })).toEqual({
      note: 'Paid in two parts',
    })
  })

  it('does not resend a list that was touched but ends up the same', () => {
    const start = startPayslipDraft(saved)
    const body = buildPayslipBody(start, {
      ...start,
      // A line added and taken away again, and a blank row left: the same list as saved.
      otherPayments: [
        { label: 'Bonus', amount: '50.00' },
        { label: '', amount: '' },
      ],
      paymentsTouched: true,
    })
    expect(body).toEqual({})
  })

  it('sends a changed amount as a number, and the same amount with spaces not at all', () => {
    const start = startPayslipDraft(saved)
    const body = (income_tax: string) =>
      buildPayslipBody(start, { ...start, amounts: { ...start.amounts, income_tax } })
    expect(body('99')).toEqual({ income_tax: 99 })
    expect(body(' 120.5 ')).toEqual({})
    // The same amount written another way is not a change either.
    expect(body('120.50')).toEqual({})
  })
})
