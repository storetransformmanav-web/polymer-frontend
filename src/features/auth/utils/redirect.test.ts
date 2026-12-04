import { describe, expect, it } from 'vitest'
import { safeReturnPath } from './redirect.ts'

describe('safeReturnPath', () => {
  it('keeps a path inside the app', () => {
    expect(safeReturnPath('/orders')).toBe('/orders')
    expect(safeReturnPath('/products/123')).toBe('/products/123')
    expect(safeReturnPath('/')).toBe('/')
  })

  it('sends anything else to the dashboard', () => {
    expect(safeReturnPath(undefined)).toBe('/')
    expect(safeReturnPath(null)).toBe('/')
    expect(safeReturnPath(42)).toBe('/')
    expect(safeReturnPath('')).toBe('/')
    expect(safeReturnPath('orders')).toBe('/')
    expect(safeReturnPath('https://evil.example')).toBe('/')
    expect(safeReturnPath('//evil.example')).toBe('/')
    expect(safeReturnPath('/\\evil.example')).toBe('/')
    expect(safeReturnPath('/\tevil')).toBe('/')
    expect(safeReturnPath('javascript:alert(1)')).toBe('/')
  })
})
