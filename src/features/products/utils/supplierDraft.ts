import { emailError } from '../../../lib/contactValidation.ts'
import {
  SUPPLIER_CODE_MAX,
  type Supplier,
  type SupplierUpdateBody,
} from '../../../lib/api/suppliers.ts'

/** What the Add / Edit supplier form holds: every box as text. */
export interface SupplierDraft {
  /** Only for a new supplier; an existing one keeps its Sage code. */
  code: string
  name: string
  contactName: string
  email: string
  phone: string
  leadTime: string
}

export const EMPTY_SUPPLIER_DRAFT: SupplierDraft = {
  code: '',
  name: '',
  contactName: '',
  email: '',
  phone: '',
  leadTime: '',
}

export const NAME_MAX = 200
export const PHONE_MAX = 40
/** The most days a lead time may be (a year). */
export const LEAD_TIME_MAX = 365

export function draftOf(supplier: Supplier | null): SupplierDraft {
  if (!supplier) return EMPTY_SUPPLIER_DRAFT
  return {
    code: supplier.code,
    name: supplier.name,
    contactName: supplier.contactName,
    email: supplier.email,
    phone: supplier.phone,
    leadTime: supplier.leadTimeDays === null ? '' : String(supplier.leadTimeDays),
  }
}

/** A supplier code: letters, numbers, `-` and `_`, up to the API's limit. */
export const CODE_PATTERN = /^[A-Za-z0-9_-]+$/

export type SupplierErrors = Partial<Record<keyof SupplierDraft, string>>

/** The problems with a draft (an empty box is allowed: it just changes nothing). */
export function supplierErrors(draft: SupplierDraft, isNew: boolean): SupplierErrors {
  const errors: SupplierErrors = {}
  if (isNew) {
    const code = draft.code.trim()
    if (code === '') errors.code = 'Enter the supplier code.'
    else if (code.length > SUPPLIER_CODE_MAX)
      errors.code = `Use ${SUPPLIER_CODE_MAX} characters or fewer.`
    else if (!CODE_PATTERN.test(code)) errors.code = 'Use letters, numbers, - and _ only.'
  }
  if (draft.name.trim().length > NAME_MAX)
    errors.name = `Use ${NAME_MAX} characters or fewer.`
  if (draft.contactName.trim().length > NAME_MAX)
    errors.contactName = `Use ${NAME_MAX} characters or fewer.`
  if (draft.email.trim() !== '') {
    const problem = emailError(draft.email)
    if (problem) errors.email = problem
  }
  if (draft.phone.trim().length > PHONE_MAX)
    errors.phone = `Use ${PHONE_MAX} characters or fewer.`
  const days = draft.leadTime.trim()
  if (days !== '') {
    if (!/^\d+$/.test(days) || Number(days) > LEAD_TIME_MAX)
      errors.leadTime = `Whole days, 0 to ${LEAD_TIME_MAX}.`
  }
  return errors
}

export interface SupplierChange {
  label: string
  from: string
  to: string
}

const DASH = '—'

/**
 * What the draft changes against the supplier (or a new one): only a box that was filled in and differs
 * is sent. A box left empty changes nothing — the API has no way to clear a value.
 */
export function supplierChanges(
  supplier: Supplier | null,
  draft: SupplierDraft,
): { body: SupplierUpdateBody; changes: SupplierChange[] } {
  const body: SupplierUpdateBody = {}
  const changes: SupplierChange[] = []
  const text = (
    key: 'name' | 'contact_name' | 'email' | 'phone',
    label: string,
    before: string,
    value: string,
  ) => {
    const next = value.trim()
    if (next === '' || next === before) return
    body[key] = next
    changes.push({ label, from: before || DASH, to: next })
  }
  text('name', 'Name', supplier?.name ?? '', draft.name)
  text('contact_name', 'Contact', supplier?.contactName ?? '', draft.contactName)
  text('email', 'Email', supplier?.email ?? '', draft.email)
  text('phone', 'Phone', supplier?.phone ?? '', draft.phone)
  const days = draft.leadTime.trim()
  if (days !== '' && Number(days) !== supplier?.leadTimeDays) {
    body.lead_time_days = Number(days)
    changes.push({
      label: 'Lead time',
      from: supplier?.leadTimeDays == null ? DASH : `${supplier.leadTimeDays} days`,
      to: `${Number(days)} days`,
    })
  }
  return { body, changes }
}
