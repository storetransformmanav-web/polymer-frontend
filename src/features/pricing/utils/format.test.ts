import { describe, expect, it } from 'vitest'
import { listPath, parseCodes, parseListAddress } from './format.ts'

describe('pricing format helpers', () => {
  it('splits typed customer codes and drops repeats', () => {
    expect(parseCodes('A1, B2;  A1\nC3')).toEqual(['A1', 'B2', 'C3'])
    expect(parseCodes('  ')).toEqual([])
  })
  it('round-trips a list address', () => {
    expect(parseListAddress('ABDULS')).toEqual({ code: 'ABDULS', kind: 'list' })
    expect(parseListAddress('customer/AB%2F1')).toEqual({
      code: 'AB/1',
      kind: 'customer',
    })
    expect(listPath('AB/1', 'customer')).toBe('/price-controlling/customer/AB%2F1')
    expect(parseListAddress(undefined)).toBeNull()
  })
})
