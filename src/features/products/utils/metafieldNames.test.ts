import { describe, expect, it } from 'vitest'
import { keyProblem, namespaceProblem } from './metafieldNames.ts'

describe('metafield namespace and key', () => {
  it('accepts what the API accepts', () => {
    expect(namespaceProblem('custom')).toBeNull()
    expect(namespaceProblem('my-group_1')).toBeNull()
    expect(keyProblem('unit_of_sale')).toBeNull()
    expect(keyProblem('ab')).toBeNull()
  })

  it('asks for a namespace and key that are missing', () => {
    expect(namespaceProblem('  ')).toBe('Enter a namespace')
    expect(keyProblem('')).toBe('Enter a key')
  })

  it('refuses what the API answers 422 to', () => {
    expect(namespaceProblem('ab')).toMatch(/3 to 255/)
    expect(namespaceProblem('my group')).toMatch(/letters, numbers/)
    expect(namespaceProblem('a.b.c')).toMatch(/letters, numbers/)
    expect(namespaceProblem('x'.repeat(256))).toMatch(/3 to 255/)
    expect(keyProblem('a')).toMatch(/2 to 64/)
    expect(keyProblem('has space')).toMatch(/letters, numbers/)
    expect(keyProblem('x'.repeat(65))).toMatch(/2 to 64/)
  })
})
