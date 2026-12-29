import { describe, expect, it } from 'vitest'
import { parseChangeLine } from './changeLine.ts'

describe('parseChangeLine', () => {
  it('splits label, old and new value', () => {
    expect(
      parseChangeLine('Variant 1 – Stock at Unit 9, London, NW10 7RX: 0 → 10'),
    ).toEqual({
      kind: 'move',
      label: 'Variant 1 – Stock at Unit 9, London, NW10 7RX',
      from: '0',
      to: '10',
    })
    expect(parseChangeLine('Title: Clear Bottle → Clear Round Bottle')).toMatchObject({
      kind: 'move',
      label: 'Title',
      from: 'Clear Bottle',
    })
  })

  it('keeps a line with no arrow as a label and a note, or as plain text', () => {
    expect(parseChangeLine('Collections: Bottles (removed)')).toEqual({
      kind: 'note',
      label: 'Collections',
      note: 'Bottles (removed)',
    })
    expect(parseChangeLine('Product deleted')).toEqual({
      kind: 'text',
      text: 'Product deleted',
    })
  })
})
