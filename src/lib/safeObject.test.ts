import { describe, expect, it } from 'vitest'
import { safeAssign } from './safeObject.ts'

describe('safeAssign', () => {
  it('copies ordinary keys', () => {
    expect(safeAssign({ a: 1 }, { b: 2, a: 3 })).toEqual({ a: 3, b: 2 })
  })

  it('never reaches the prototype, even from parsed JSON', () => {
    const target: Record<string, unknown> = {}
    safeAssign(
      target,
      JSON.parse('{"__proto__":{"polluted":true},"constructor":1,"ok":1}'),
    )
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(Object.getPrototypeOf(target)).toBe(Object.prototype)
    expect(target).toEqual({ ok: 1 })
  })

  it('accepts nothing', () => {
    expect(safeAssign({ a: 1 }, null)).toEqual({ a: 1 })
  })
})
