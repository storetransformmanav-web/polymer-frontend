import { describe, expect, it } from 'vitest'
import { readDetailFields } from './productOperations.ts'

describe('readDetailFields', () => {
  it('reads the nested answer: fields, source labels and access', () => {
    const result = readDetailFields({
      code: 200,
      fields: {
        groups: [{ key: 'pallet', label: 'Pallet', section: 'details' }],
        fields: [
          {
            key: 'sold_as',
            label: 'Sold as',
            group: 'case_pack',
            section: 'details',
            type: 'choice',
            editable: true,
            edited_in: 'operations',
            patch_key: 'sold_as',
            choices: [{ value: 'case', label: 'By the case' }],
          },
        ],
        sources: [{ value: 'crm', label: 'Entered by staff' }],
        can_edit: true,
        can_see_costs: false,
      },
    })
    expect(result.fields[0]).toMatchObject({
      key: 'sold_as',
      label: 'Sold as',
      editable: true,
    })
    expect(result.fields[0]?.choices[0]?.label).toBe('By the case')
    expect(result.sources.crm).toBe('Entered by staff')
    expect(result.groups[0]?.label).toBe('Pallet')
    expect(result.canEdit).toBe(true)
    expect(result.canSeeCosts).toBe(false)
  })
})
