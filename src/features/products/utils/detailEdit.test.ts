import { describe, expect, it } from 'vitest'
import type { DetailField } from '../../../lib/api/productOperations.ts'
import {
  buildPatchBody,
  changedFields,
  fieldError,
  packNotNeeded,
  startDraft,
  valueToSend,
} from './detailEdit.ts'

const base: DetailField = {
  key: 'case_quantity',
  label: 'Case quantity',
  group: 'case',
  section: 'details',
  unit: 'units',
  help: '',
  type: 'number',
  editable: true,
  editedIn: 'operations',
  patchKey: 'case_quantity',
  choices: [],
  costs: false,
  optional: false,
  limits: {
    min: 1,
    greaterThan: null,
    max: 1000000,
    decimalPlaces: 0,
    maxLength: null,
    maxItems: null,
    pattern: '',
    patternHint: '',
  },
  picker: '',
  appliesTo: 'case',
  clientRef: '',
  clientField: '',
  clientDescription: '',
  clientNote: '',
}
const size: DetailField = {
  ...base,
  key: 'case_size',
  label: 'Case dimensions',
  type: 'size',
  patchKey: 'case_size',
  limits: { ...base.limits, min: 1, max: 20000 },
}
const weight: DetailField = {
  ...base,
  key: 'case_weight_kg',
  label: 'Case weight',
  type: 'decimal',
  patchKey: 'case_weight_kg',
  limits: { ...base.limits, min: null, greaterThan: 0, max: null, decimalPlaces: 3 },
}

describe('detail editing', () => {
  it('starts a size from the backend object and an empty one as three empty boxes', () => {
    expect(startDraft(size, { length_mm: 400, width_mm: 300, height_mm: 250 })).toEqual([
      '400',
      '300',
      '250',
    ])
    expect(startDraft(size, null)).toEqual(['', '', ''])
  })

  it('checks the backend limits', () => {
    expect(fieldError(base, '0')).toMatch(/at least 1/)
    expect(fieldError(base, '2.5')).toMatch(/whole number/)
    expect(fieldError(base, '260')).toBe('')
    expect(fieldError(weight, '0')).toMatch(/more than 0/)
    expect(fieldError(weight, '7.1234')).toMatch(/3 decimal/)
    expect(fieldError(size, ['400', '', ''])).toMatch(/all empty/)
    expect(fieldError(size, ['400', '300', '25000'])).toMatch(/at most 20000/)
    expect(fieldError(size, ['', '', ''])).toBe('')
  })

  it('sends numbers as numbers, decimals as text, a size as three mm values and empty as null', () => {
    expect(valueToSend(base, '260')).toBe(260)
    expect(valueToSend(weight, '7.000')).toBe('7.000')
    expect(valueToSend(size, ['400', '300', '250'])).toEqual({
      length_mm: 400,
      width_mm: 300,
      height_mm: 250,
    })
    expect(valueToSend(size, ['', '', ''])).toBeNull()
    expect(valueToSend(base, '')).toBeNull()
  })

  it('builds a body of only the changed fields, by patch key', () => {
    const start = { case_quantity: '1400', case_weight_kg: '' }
    const draft = { case_quantity: '1400', case_weight_kg: '7' }
    const changes = changedFields([base, weight], start, draft)
    expect(buildPatchBody(changes)).toEqual({ case_weight_kg: '7' })
  })

  it('does not need the Pack group unless sold by the pack or split into packs', () => {
    expect(packNotNeeded({ sold_as: null, packs_per_case: null })).toBe(true)
    expect(packNotNeeded({ sold_as: 'case', packs_per_case: 1 })).toBe(true)
    expect(packNotNeeded({ sold_as: 'case', packs_per_case: 20 })).toBe(false)
    expect(packNotNeeded({ sold_as: 'pack', packs_per_case: null })).toBe(false)
  })
})

describe('the matching items field', () => {
  const items: DetailField = {
    ...base,
    key: 'matching_items',
    label: 'Does product have a matching item?',
    type: 'items',
    patchKey: 'matching_variant_ids',
  }

  it('starts from the chosen variants and sends the full list of ids', () => {
    const start = startDraft(items, [
      { variant_id: 'v1', title: 'Lid' },
      { id: 'v2', title: 'Base' },
    ])
    expect(start).toEqual(['v1', 'v2'])
    const body = buildPatchBody(
      changedFields([items], { matching_items: start }, { matching_items: ['v1'] }),
    )
    expect(body).toEqual({ matching_variant_ids: ['v1'] })
  })

  it('sends [] for "No", never null', () => {
    const body = buildPatchBody(
      changedFields([items], { matching_items: ['v1'] }, { matching_items: [] }),
    )
    expect(body).toEqual({ matching_variant_ids: [] })
    expect(valueToSend(items, [])).toEqual([])
  })

  it('never sends the removed has_matching_item or item_part', () => {
    const body = buildPatchBody(
      changedFields([items], { matching_items: [] }, { matching_items: ['v9'] }),
    )
    expect(Object.keys(body)).toEqual(['matching_variant_ids'])
  })
})
