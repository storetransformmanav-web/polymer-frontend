import { describe, expect, it } from 'vitest'
import { mailHref } from './mailto.ts'

describe('mailHref', () => {
  it('links one plain address', () => {
    expect(mailHref('orders@example.com')).toBe('mailto:orders@example.com')
    expect(mailHref('  orders@example.com ')).toBe('mailto:orders@example.com')
  })

  it('refuses anything that is not one plain address', () => {
    expect(mailHref('')).toBeNull()
    expect(mailHref(null)).toBeNull()
    expect(mailHref('not an email')).toBeNull()
    expect(mailHref('a@example.com?bcc=b@example.com')).toBeNull()
    expect(mailHref('a@example.com&subject=Hi')).toBeNull()
    expect(mailHref('Name <a@example.com>')).toBeNull()
    expect(mailHref('a@example.com, b@example.com')).toBeNull()
  })
})
