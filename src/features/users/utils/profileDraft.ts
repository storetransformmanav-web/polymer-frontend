/**
 * The profile's edit mode: every field of the Overview as typed, beside the values they started
 * from. Only what differs from that start is checked and sent, so a field nobody touched never
 * reverts a change made meanwhile (a quick edit, or someone else's).
 */
import type {
  UserCreateEmployee,
  UserDetail,
  UserUpdateBody,
} from '../../../lib/api/endpoints.ts'
import { formatDate } from '../../../lib/format.ts'
import { buildUserUpdateBody, type UserChange } from './userEdit.ts'
import { normalizeUkField, validateUkField } from '../../../lib/ukValidation.ts'

/** The employee details that are one line of text (or a date, a time or a number of minutes). */
export type EmployeeField =
  | 'position'
  | 'department'
  | 'joining_date'
  | 'leaving_date'
  | 'date_of_birth'
  | 'shift_start'
  | 'late_grace_minutes'
  | 'address_line1'
  | 'address_line2'
  | 'city'
  | 'postcode'
  | 'tax_code'
  | 'ni_number'
  | 'ni_category'
  | 'emergency_name'
  | 'emergency_phone'

type AccountField = 'firstName' | 'lastName' | 'email' | 'phone'

export type ProfileField = AccountField | 'manager_user_id' | EmployeeField

export type ProfileValues = Record<ProfileField, string>

export interface ProfileDraft {
  /** As saved when Edit was pressed. */
  base: ProfileValues
  /** As typed. */
  values: ProfileValues
  /** The manager's name at that moment, for the question's "from". */
  baseManagerName: string
}

export const FIELD_LABELS: Record<ProfileField, string> = {
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  phone: 'Phone',
  position: 'Position',
  department: 'Department',
  manager_user_id: 'Manager',
  joining_date: 'Joining date',
  leaving_date: 'Leaving date',
  shift_start: 'Shift starts',
  late_grace_minutes: 'Late grace (minutes)',
  date_of_birth: 'Date of birth',
  tax_code: 'Tax code',
  ni_number: 'NI number',
  ni_category: 'NI category',
  address_line1: 'Address line 1',
  address_line2: 'Address line 2',
  city: 'City',
  postcode: 'Postcode',
  emergency_name: 'Contact name',
  emergency_phone: 'Contact phone',
}

export const DATE_FIELDS: ReadonlySet<ProfileField> = new Set<ProfileField>([
  'joining_date',
  'leaving_date',
  'date_of_birth',
])

/** What the details answer holds for one of those fields ('' when it has nothing). */
export function readEmployee(user: UserDetail, field: EmployeeField): string {
  const e = user.employee
  const text = (value: string | null | undefined) => (value ?? '').trim()
  switch (field) {
    case 'position':
      return text(e?.position)
    case 'department':
      return text(e?.department)
    case 'joining_date':
      return text(e?.joining_date).slice(0, 10)
    case 'leaving_date':
      return text(e?.leaving_date).slice(0, 10)
    case 'date_of_birth':
      return text(e?.date_of_birth).slice(0, 10)
    case 'shift_start':
      return text(e?.shift_start)
    case 'late_grace_minutes':
      return e?.late_grace_minutes == null ? '' : String(e.late_grace_minutes)
    case 'address_line1':
      return text(e?.address?.line1)
    case 'address_line2':
      return text(e?.address?.line2)
    case 'city':
      return text(e?.address?.city)
    case 'postcode':
      return text(e?.address?.postcode)
    case 'tax_code':
      return text(e?.tax_code)
    case 'ni_number':
      return text(e?.ni_number)
    case 'ni_category':
      return text(e?.ni_category)
    case 'emergency_name':
      return text(e?.emergency_contact?.name)
    case 'emergency_phone':
      return text(e?.emergency_contact?.phone)
  }
}

function readField(user: UserDetail, field: ProfileField): string {
  if (field === 'firstName') return user.first_name
  if (field === 'lastName') return user.last_name
  if (field === 'email') return user.email
  if (field === 'phone') return user.phone ?? ''
  if (field === 'manager_user_id') return user.employee?.manager?.user_id ?? ''
  return readEmployee(user, field)
}

const FIELDS = Object.keys(FIELD_LABELS) as ProfileField[]

export function startDraft(user: UserDetail): ProfileDraft {
  const base = Object.fromEntries(
    FIELDS.map((field) => [field, readField(user, field)]),
  ) as ProfileValues
  return {
    base,
    values: { ...base },
    baseManagerName: user.employee?.manager?.full_name ?? '',
  }
}

export function changedFields(draft: ProfileDraft): ProfileField[] {
  return FIELDS.filter((field) => draft.values[field].trim() !== draft.base[field].trim())
}

export type ProfileErrors = Partial<Record<ProfileField, string>>

/**
 * Only changed fields are checked (UK formats: phone, postcode, NI number, tax code, dates…), so
 * an odd value already saved never blocks another edit. The dates are checked against each
 * other as typed (joining before leaving, after the date of birth).
 */
export function validateProfile(draft: ProfileDraft): ProfileErrors {
  const errors: ProfileErrors = {}
  for (const field of changedFields(draft)) {
    if (field === 'manager_user_id') continue
    const problem = validateUkField(field, draft.values[field], draft.values)
    if (problem) errors[field] = problem
  }
  return errors
}

/** A changed value as it is sent: trimmed, and in its UK form (postcode in capitals…). */
const sendValue = (draft: ProfileDraft, field: ProfileField) =>
  field === 'manager_user_id'
    ? draft.values[field].trim()
    : normalizeUkField(field, draft.values[field])

const ACCOUNT_FIELDS: ReadonlySet<ProfileField> = new Set<ProfileField>([
  'firstName',
  'lastName',
  'email',
  'phone',
])

/** One `PUT /users/{user_id}` body holding every change (only the changed employee details). */
export function buildProfileBody(user: UserDetail, draft: ProfileDraft): UserUpdateBody {
  const account: UserChange = {}
  const employee: Record<string, string | number> = {}
  for (const field of changedFields(draft)) {
    const value = sendValue(draft, field)
    if (ACCOUNT_FIELDS.has(field)) account[field as AccountField] = value
    else employee[field] = field === 'late_grace_minutes' ? Number(value) : value
  }
  const body = buildUserUpdateBody(user, account)
  return Object.keys(employee).length > 0
    ? { ...body, employee: employee as UserCreateEmployee }
    : body
}

/** The changes in words, for the "Are you sure?" question. */
export function describeChanges(
  draft: ProfileDraft,
  managerName: (id: string) => string,
) {
  return changedFields(draft).map((field) => {
    const show = (value: string) =>
      value === '' ? '—' : DATE_FIELDS.has(field) ? formatDate(value) : value
    const from = draft.base[field].trim()
    const to = sendValue(draft, field)
    return field === 'manager_user_id'
      ? {
          label: FIELD_LABELS[field],
          from: draft.baseManagerName || 'No manager',
          to: managerName(to),
        }
      : { label: FIELD_LABELS[field], from: show(from), to: show(to) }
  })
}
