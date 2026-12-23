import { describe, expect, it } from 'vitest'
import type { Supplier } from '../../../lib/api/suppliers.ts'
import {
  EMPTY_SUPPLIER_DRAFT,
  draftOf,
  supplierChanges,
  supplierErrors,
} from './supplierDraft.ts'

const supplier: Supplier = {
  code: 'JEN001',
  name: '',
  contactName: '',
  email: '',
  phone: '',
  leadTimeDays: null,
  address: '',
  note: '',
  products: 38,
  updatedAt: '',
}

describe('supplierChanges', () => {
  it('sends only the boxes that were filled in and changed', () => {
    const draft = {
      ...draftOf(supplier),
      name: ' Example Packaging Ltd ',
      email: 'sales@example.com',
      leadTime: '28',
    }
    const { body, changes } = supplierChanges(supplier, draft)
    expect(body).toEqual({
      name: 'Example Packaging Ltd',
      email: 'sales@example.com',
      lead_time_days: 28,
    })
    expect(changes.map((c) => c.label)).toEqual(['Name', 'Email', 'Lead time'])
    expect(changes[2]).toEqual({ label: 'Lead time', from: '—', to: '28 days' })
  })

  it('sends nothing for empty boxes or unchanged values', () => {
    const known = { ...supplier, name: 'Acme', leadTimeDays: 7 }
    const { body } = supplierChanges(known, { ...draftOf(known), phone: '' })
    expect(body).toEqual({})
  })
})

describe('supplierErrors', () => {
  it('checks the code of a new supplier, the email and the lead time', () => {
    expect(supplierErrors(EMPTY_SUPPLIER_DRAFT, true).code).toBeTruthy()
    expect(
      supplierErrors({ ...EMPTY_SUPPLIER_DRAFT, code: 'A B' }, true).code,
    ).toBeTruthy()
    expect(
      supplierErrors({ ...EMPTY_SUPPLIER_DRAFT, code: 'NEW-1' }, true).code,
    ).toBeUndefined()
    expect(
      supplierErrors({ ...EMPTY_SUPPLIER_DRAFT, email: 'nope' }, false).email,
    ).toBeTruthy()
    expect(
      supplierErrors({ ...EMPTY_SUPPLIER_DRAFT, leadTime: '1.5' }, false).leadTime,
    ).toBeTruthy()
    expect(supplierErrors({ ...EMPTY_SUPPLIER_DRAFT, leadTime: '28' }, false)).toEqual({})
  })
})
