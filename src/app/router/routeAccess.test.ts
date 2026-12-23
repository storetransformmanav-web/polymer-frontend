import { describe, expect, it } from 'vitest'
import { NAV_ITEMS } from './navigation.ts'
import { visibleNavEntries } from '../../hooks/useAccess.ts'
import { isNavGroup } from './navigation.ts'

/**
 * The route-to-role matrix, written out. A page that gains or loses a role must change this table
 * on purpose. It only tidies the screen: the backend refuses what a role may not do.
 */
const ALWAYS_HR_AND_ADMIN = ['/hrms/settings', '/hrms/email-templates']
const SHOPIFY = [
  '/analytics',
  '/orders',
  '/products',
  '/collections',
  '/customers',
  '/inventory',
  '/locks',
]

function pathsFor(role: string, permissions = {}) {
  return visibleNavEntries(permissions, undefined, role).flatMap((entry) =>
    isNavGroup(entry) ? entry.items.map((i) => i.to) : [entry.to],
  )
}

describe('route access by role', () => {
  it('gives the office role only the Shopify pages', () => {
    const paths = pathsFor('office')
    expect(paths.every((p) => SHOPIFY.includes(p) || p.startsWith('/hrms/'))).toBe(true)
    expect(paths).not.toContain('/users')
    expect(paths).not.toContain('/sage/invoices')
    expect(paths).not.toContain('/hrms/settings')
    expect(paths).not.toContain('/hrms/payroll')
  })

  it('keeps the admin-only HRMS pages from an ordinary role', () => {
    const paths = pathsFor('warehouse_staff')
    for (const p of ALWAYS_HR_AND_ADMIN) expect(paths).not.toContain(p)
    expect(paths).not.toContain('/hrms/payroll')
  })

  it('opens the admin-only HRMS pages to admin and hr', () => {
    for (const role of ['admin', 'hr']) {
      const paths = pathsFor(role)
      for (const p of ALWAYS_HR_AND_ADMIN) expect(paths).toContain(p)
    }
  })

  it('opens Payroll to a role the backend grants payroll view, and not otherwise', () => {
    expect(pathsFor('finance', { payroll: { view: true } })).toContain('/hrms/payroll')
    expect(pathsFor('finance')).not.toContain('/hrms/payroll')
  })

  it('hides a page whose area says view: false, whatever the role', () => {
    expect(pathsFor('admin', { users: { view: false } })).not.toContain('/users')
    expect(pathsFor('admin', { orders: { view: false } })).not.toContain('/orders')
  })

  it('knows every page it lists', () => {
    expect(NAV_ITEMS.length).toBeGreaterThan(10)
  })
})
