import { describe, expect, it } from 'vitest'
import { moveCard, normalizeCardOrder, stepCard } from './cardOrder.ts'

const KEYS = ['a', 'b', 'c', 'd'] as const

describe('normalizeCardOrder', () => {
  it('keeps a saved order of the cards that exist', () => {
    expect(normalizeCardOrder(['c', 'a', 'd', 'b'], KEYS)).toEqual(['c', 'a', 'd', 'b'])
  })

  it('drops unknown and repeated names and adds missing cards at the end', () => {
    expect(normalizeCardOrder(['d', 'zzz', 'd', 'b'], KEYS)).toEqual(['d', 'b', 'a', 'c'])
  })

  it('falls back to the cards’ own order for anything unusable', () => {
    expect(normalizeCardOrder(null, KEYS)).toEqual([...KEYS])
    expect(normalizeCardOrder('abcd', KEYS)).toEqual([...KEYS])
    expect(normalizeCardOrder({ a: 1 }, KEYS)).toEqual([...KEYS])
    expect(normalizeCardOrder([1, null, {}], KEYS)).toEqual([...KEYS])
  })

  it('lets a card disappear (the answer no longer has it)', () => {
    expect(normalizeCardOrder(['d', 'c', 'b', 'a'], ['a', 'b', 'd'])).toEqual([
      'd',
      'b',
      'a',
    ])
  })
})

describe('moveCard', () => {
  it('puts a card where another one is, the others shifting', () => {
    expect(moveCard([...KEYS], 'a', 'c')).toEqual(['b', 'c', 'a', 'd'])
    expect(moveCard([...KEYS], 'd', 'a')).toEqual(['d', 'a', 'b', 'c'])
    expect(moveCard([...KEYS], 'b', 'd')).toEqual(['a', 'c', 'd', 'b'])
  })

  it('changes nothing for the same card or an unknown one', () => {
    expect(moveCard([...KEYS], 'b', 'b')).toEqual([...KEYS])
    expect(moveCard([...KEYS], 'b', 'zzz' as never)).toEqual([...KEYS])
  })

  it('never mutates its input', () => {
    const order = [...KEYS]
    moveCard(order, 'a', 'd')
    expect(order).toEqual([...KEYS])
  })
})

describe('stepCard', () => {
  it('moves a card one place', () => {
    expect(stepCard([...KEYS], 'b', -1)).toEqual(['b', 'a', 'c', 'd'])
    expect(stepCard([...KEYS], 'b', 1)).toEqual(['a', 'c', 'b', 'd'])
  })

  it('stays at either end', () => {
    expect(stepCard([...KEYS], 'a', -1)).toEqual([...KEYS])
    expect(stepCard([...KEYS], 'd', 1)).toEqual([...KEYS])
  })
})
