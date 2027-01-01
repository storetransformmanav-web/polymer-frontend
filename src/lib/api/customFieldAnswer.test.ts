import { describe, expect, it } from 'vitest'
import { readCustomFieldAnswer } from './endpoints.ts'

describe('readCustomFieldAnswer', () => {
  it('reads the message, the field the backend made and new_field', () => {
    const answer = readCustomFieldAnswer('id-1', {
      code: 200,
      status: 'OK',
      message: 'Custom field “Material” added.',
      result: {
        product_id: 'id-1',
        sync_status: 'pending',
        push_id: 'push-1',
        namespace: 'custom',
        key: 'material',
        type: 'single_line_text_field',
        new_field: true,
      },
    })
    expect(answer.message).toBe('Custom field “Material” added.')
    expect(answer.namespace).toBe('custom')
    expect(answer.key).toBe('material')
    expect(answer.type).toBe('single_line_text_field')
    expect(answer.newField).toBe(true)
    expect(answer.write.push_id).toBe('push-1')
    expect(answer.product).toBeNull()
  })

  it('copes with fields at the top level and a missing answer', () => {
    expect(
      readCustomFieldAnswer('id-1', { message: 'ok', new_field: false }).newField,
    ).toBe(false)
    expect(readCustomFieldAnswer('id-1', null).write.product_id).toBe('id-1')
  })
})
