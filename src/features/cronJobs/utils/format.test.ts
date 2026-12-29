import { describe, expect, it } from 'vitest'
import { healthTone, numberText, numbersOf, plainWord, took } from './format.ts'

describe('cron job formatting', () => {
  it('colours health: green working, orange late, red failing, grey the rest', () => {
    expect(healthTone('working')).toBe('success')
    expect(healthTone('late')).toBe('warning')
    expect(healthTone('failing')).toBe('danger')
    expect(healthTone('switched_off')).toBe('neutral')
    expect(healthTone('never_run')).toBe('neutral')
  })

  it('shows how long a call took', () => {
    expect(took(41)).toBe('41 s')
    expect(took(125)).toBe('2 min 5 s')
    expect(took(null)).toBe('—')
  })

  it('writes a number as "label: value" whatever shape the backend uses', () => {
    expect(numberText({ label: 'Products changed', value: 12 })).toBe(
      'Products changed: 12',
    )
    expect(numberText(['Orders saved', 3])).toBe('Orders saved: 3')
    expect(numberText('12 saved')).toBe('12 saved')
    expect(numbersOf([null, { label: 'A', value: 1 }])).toEqual(['A: 1'])
  })

  it('makes a key readable', () => {
    expect(plainWord('switched_off')).toBe('Switched off')
  })
})
