import { describe, expect, it } from 'vitest'
import { moneyError, parseMoney } from './money.ts'

describe('reading a typed amount of money', () => {
  it('reads plain amounts, a £ in front and commas between thousands', () => {
    expect(parseMoney('1250.5')).toBe(1250.5)
    expect(parseMoney(' £1,250.50 ')).toBe(1250.5)
    expect(parseMoney('.75')).toBe(0.75)
    expect(parseMoney('0')).toBe(0)
  })

  it('gives null for an empty box and NaN for anything that is not a plain amount', () => {
    expect(parseMoney('   ')).toBeNull()
    expect(parseMoney('£')).toBeNull()
    for (const typed of ['1e3', '0x10', '-5', '12.345', '1,25', 'abc'])
      expect(parseMoney(typed)).toBeNaN()
  })
})

describe('why an amount cannot be saved', () => {
  it('lets an empty box through unless it is required', () => {
    expect(moneyError('')).toBeNull()
    expect(moneyError(' ', { required: 'Enter the amount.' })).toBe('Enter the amount.')
  })

  it('says what is wrong in each case', () => {
    expect(moneyError('-5')).toBe('Enter the amount without a minus sign.')
    expect(moneyError('12.345')).toBe('Use at most two decimal places (pence).')
    expect(moneyError('1e3')).toBe('Enter numbers only, for example 1250.50.')
    expect(moneyError('0', { min: 'positive' })).toBe('Enter an amount above 0.')
    expect(moneyError('0', { min: 'zero' })).toBeNull()
    expect(moneyError('1001', { max: 1000 })).toBe(
      'Enter an amount of £1,000.00 or less.',
    )
    expect(moneyError('£1,000', { max: 1000, min: 'positive' })).toBeNull()
  })
})
