import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { APPROVED_DEPENDENCIES, APPROVED_DEV_DEPENDENCIES } from './approvedPackages.ts'

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

describe('dependency allowlist', () => {
  it('lists every dependency in package.json (a new package needs a decision)', () => {
    const missing = Object.keys(pkg.dependencies ?? {}).filter(
      (name) => !APPROVED_DEPENDENCIES.includes(name),
    )
    expect(missing).toEqual([])
  })

  it('lists every dev dependency in package.json', () => {
    const missing = Object.keys(pkg.devDependencies ?? {}).filter(
      (name) => !APPROVED_DEV_DEPENDENCIES.includes(name),
    )
    expect(missing).toEqual([])
  })

  it('keeps no package listed that is no longer used', () => {
    const all = new Set([
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.devDependencies ?? {}),
    ])
    const stale = [...APPROVED_DEPENDENCIES, ...APPROVED_DEV_DEPENDENCIES].filter(
      (name) => !all.has(name),
    )
    expect(stale).toEqual([])
  })
})
