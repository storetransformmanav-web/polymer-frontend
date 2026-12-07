/**
 * UK checks for a person's details — a user's page (`PUT /users/{user_id}`: its edit mode and
 * small pencils) and My profile (`PUT /hr/profile`). Each check returns the reason a value can't be saved, or null. An empty
 * value is fine for every field except the first name and the email (the update API marks none
 * required, and a box emptied on purpose clears it). The backend still has the last word.
 *
 * `normalizeField` turns an accepted value into the form it is sent in (a postcode in capitals
 * with one space, an NI number in capitals without spaces…), so "sw1a1aa" saves as "SW1A 1AA".
 * `filterUkInput` drops, as it is typed or pasted, any character a field can never hold (letters
 * in a phone number, symbols in a postcode…), so only possible values can be entered.
 *
 * The phone, email and postcode rules themselves are the reusable checks in
 * `contactValidation.ts` (tested in `contactValidation.test.ts`).
 */
import {
  emailError,
  normalizeEmail,
  normalizeUkPhone,
  normalizeUkPostcode,
  ukPhoneError,
  ukPostcodeError,
} from './contactValidation.ts'

const validateFirstName = (value: string): string | null =>
  value.trim() === '' ? 'Enter a first name' : null

/** Every profile field these checks know (the profile draft's names). */
export type UkField =
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'phone'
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

/** The other values a check may compare with (joining vs leaving date, birth vs joining). */
export type RelatedValues = Partial<Record<UkField, string>>

/** The longest value each field takes. */
export const UK_LIMITS: Record<UkField, number> = {
  firstName: 80,
  lastName: 80,
  email: 254,
  phone: 20,
  position: 100,
  department: 100,
  joining_date: 10,
  leaving_date: 10,
  date_of_birth: 10,
  shift_start: 5,
  late_grace_minutes: 3,
  address_line1: 120,
  address_line2: 120,
  city: 60,
  postcode: 8,
  tax_code: 10,
  ni_number: 13,
  ni_category: 1,
  emergency_name: 80,
  emergency_phone: 20,
}

/** Letters (accents too), spaces, apostrophes, hyphens and full stops: a person's name. */
const NAME = /^[\p{L}][\p{L}\p{M}' .-]*$/u
/** A place name: letters, spaces, apostrophes, hyphens, full stops and commas. */
const PLACE = /^[\p{L}][\p{L}\p{M}' .,-]*$/u
/** Free text without control characters or markup brackets. */
const PLAIN = /^[^<>\p{Cc}]*$/u

/**
 * A National Insurance number: two prefix letters (D, F, I, Q, U and V never; O never second;
 * BG, GB, KN, NK, NT, TN and ZZ are not issued), six digits and a suffix A–D.
 */
const NI_NUMBER =
  /^(?!BG|GB|KN|NK|NT|TN|ZZ)[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z]\d{6}[A-D]$/

/** The NI category letters HMRC uses. */
const NI_CATEGORIES = new Set('ABCDEFHIJKLMNSVXZ'.split(''))

/**
 * A PAYE tax code: an optional S (Scotland) or C (Wales) prefix, then a number with a suffix
 * letter (1257L, 1257M, 1257N, 1257T…), a K code (K475), or BR / D0 / D1 / D2 / NT / 0T; an
 * emergency marker (W1, M1 or X) may follow.
 */
const TAX_CODE = /^[SC]?(?:\d{1,6}[LMNTPY]|K\d{1,6}|BR|D[0-2]|NT|0T)(?: ?(?:W1|M1|X))?$/

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const TIME_24H = /^([01]\d|2[0-3]):[0-5]\d$/

/** A real calendar day in `YYYY-MM-DD`, as a UTC time, or null. */
function readDay(value: string): number | null {
  const match = ISO_DATE.exec(value)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const time = Date.UTC(year, month - 1, day)
  const date = new Date(time)
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? time
    : null
}

/** Today at midnight UTC. */
function today(now: Date = new Date()): number {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
}

/** Whole years between two days. */
function yearsBetween(from: number, to: number): number {
  const a = new Date(from)
  const b = new Date(to)
  let years = b.getUTCFullYear() - a.getUTCFullYear()
  if (
    b.getUTCMonth() < a.getUTCMonth() ||
    (b.getUTCMonth() === a.getUTCMonth() && b.getUTCDate() < a.getUTCDate())
  ) {
    years -= 1
  }
  return years
}

const tooLong = (field: UkField, value: string) =>
  value.length > UK_LIMITS[field] ? `Use ${UK_LIMITS[field]} characters or fewer` : null

/** The reason a value can't be saved, or null. */
export function validateUkField(
  field: UkField,
  raw: string,
  related: RelatedValues = {},
  now: Date = new Date(),
): string | null {
  const value = raw.trim()

  if (field === 'firstName') {
    return (
      validateFirstName(value) ??
      tooLong(field, value) ??
      (NAME.test(value) ? null : 'Use letters, spaces, hyphens or apostrophes only')
    )
  }
  if (field === 'email') return emailError(value)
  if (value === '') return null

  switch (field) {
    case 'lastName':
    case 'emergency_name':
      return (
        tooLong(field, value) ??
        (NAME.test(value) ? null : 'Use letters, spaces, hyphens or apostrophes only')
      )

    case 'phone':
    case 'emergency_phone':
      return ukPhoneError(value)

    case 'postcode':
      return ukPostcodeError(value)

    case 'ni_number': {
      const compact = value.replace(/\s+/g, '').toUpperCase()
      return NI_NUMBER.test(compact) ? null : 'Enter an NI number, e.g. QQ 12 34 56 C'
    }

    case 'ni_category':
      return NI_CATEGORIES.has(value.toUpperCase())
        ? null
        : 'Enter one NI category letter, e.g. A (A, B, C, D, E, F, H, I, J, K, L, M, N, S, V, X or Z)'

    case 'tax_code': {
      const compact = value.replace(/\s+/g, ' ').toUpperCase()
      return TAX_CODE.test(compact)
        ? null
        : 'Enter a UK tax code, e.g. 1257L, S1257L, BR or K475'
    }

    case 'shift_start':
      return TIME_24H.test(value) ? null : 'Enter a 24-hour time, e.g. 08:00'

    case 'late_grace_minutes': {
      if (!/^\d+$/.test(value)) return 'Enter whole minutes, e.g. 5 (0 for none)'
      return Number(value) <= 240 ? null : 'Use 240 minutes or fewer'
    }

    case 'date_of_birth': {
      const day = readDay(value)
      if (day === null) return 'Enter a real date'
      if (day >= today(now)) return 'The date of birth must be in the past'
      const age = yearsBetween(day, today(now))
      if (age < 16) return 'They must be at least 16 years old'
      if (age > 100) return 'Check the year: that makes them over 100'
      return null
    }

    case 'joining_date': {
      const day = readDay(value)
      if (day === null) return 'Enter a real date'
      if (yearsBetween(today(now), day) >= 1)
        return 'The joining date is more than a year away'
      const birth = readDay((related.date_of_birth ?? '').trim())
      if (birth !== null && day <= birth)
        return 'The joining date must be after the date of birth'
      const left = readDay((related.leaving_date ?? '').trim())
      if (left !== null && day > left)
        return 'The joining date can’t be after the leaving date'
      return null
    }

    case 'leaving_date': {
      const day = readDay(value)
      if (day === null) return 'Enter a real date'
      const joined = readDay((related.joining_date ?? '').trim())
      if (joined !== null && day < joined)
        return 'The leaving date can’t be before the joining date'
      return null
    }

    case 'city':
      return (
        tooLong(field, value) ??
        (PLACE.test(value) ? null : 'Use letters, spaces and hyphens only, e.g. London')
      )

    case 'position':
    case 'department':
    case 'address_line1':
    case 'address_line2':
      return (
        tooLong(field, value) ?? (PLAIN.test(value) ? null : 'Remove the < > characters')
      )
  }
}

/** An accepted value in the form it is sent in. */
export function normalizeUkField(field: UkField, raw: string): string {
  const value = raw.trim().replace(/\s+/g, ' ')
  if (value === '') return ''
  switch (field) {
    case 'email':
      return (normalizeEmail(value) ?? value).toLowerCase()
    case 'phone':
    case 'emergency_phone':
      // Stored with its country code: "07123 456789" → "+447123456789".
      return normalizeUkPhone(value) ?? value
    case 'postcode':
      return normalizeUkPostcode(value) ?? value.toUpperCase()
    case 'ni_number':
      return value.replace(/\s+/g, '').toUpperCase()
    case 'ni_category':
    case 'tax_code':
      return value.toUpperCase()
    default:
      return value
  }
}

/** A typing hint for each box (the browser's keyboard on a phone). */
export const UK_INPUT_MODE: Partial<
  Record<UkField, 'tel' | 'numeric' | 'email' | 'text'>
> = {
  phone: 'tel',
  emergency_phone: 'tel',
  late_grace_minutes: 'numeric',
  email: 'email',
}

/**
 * An example in every empty box (date and time boxes show the browser's own format instead).
 * The names, numbers and addresses are made-up examples, never real people's details.
 */
export const UK_PLACEHOLDERS: Record<UkField, string> = {
  firstName: 'e.g. Jane',
  lastName: 'e.g. Smith',
  email: 'e.g. jane.smith@company.co.uk',
  phone: 'e.g. 07123 456789 or +44 7123 456789',
  position: 'e.g. Warehouse Associate',
  department: 'e.g. Logistics',
  joining_date: 'YYYY-MM-DD',
  leaving_date: 'YYYY-MM-DD',
  date_of_birth: 'YYYY-MM-DD',
  shift_start: 'e.g. 08:00',
  late_grace_minutes: 'e.g. 5',
  address_line1: 'e.g. 10 High Street',
  address_line2: 'e.g. Flat 2 (optional)',
  city: 'e.g. London',
  postcode: 'e.g. SW1A 1AA',
  tax_code: 'e.g. 1257L',
  ni_number: 'e.g. QQ 12 34 56 C',
  ni_category: 'e.g. A',
  emergency_name: 'e.g. John Smith',
  emergency_phone: 'e.g. 07123 456789',
}

/** A security PIN: 4 or 6 digits, as on Add user. */
export function validateSecurityPin(raw: string): string | null {
  const value = raw.trim()
  if (value === '') return 'Enter a PIN'
  if (!/^\d+$/.test(value)) return 'Use digits only'
  if (value.length !== 4 && value.length !== 6) return 'Use 4 or 6 digits'
  return null
}

/**
 * What may be typed into each box: characters a field can never hold are dropped as they are
 * typed or pasted (a letter in a phone number, a symbol in a postcode…), and the codes are kept
 * in capitals. The full check (`validateUkField`) still runs before anything is sent.
 */
export function filterUkInput(field: UkField, value: string): string {
  switch (field) {
    case 'firstName':
    case 'lastName':
    case 'emergency_name':
      return value.replace(/[^\p{L}\p{M}' .-]/gu, '')
    case 'city':
      return value.replace(/[^\p{L}\p{M}' .,-]/gu, '')
    case 'email':
      return value.replace(/\s/g, '')
    case 'phone':
    case 'emergency_phone':
      // Digits, spaces and hyphens; a + only as the very first character.
      return value.replace(/[^\d +-]/g, '').replace(/(?!^)\+/g, '')
    case 'postcode':
    case 'tax_code':
    case 'ni_number':
      return value.replace(/[^A-Za-z0-9 ]/g, '').toUpperCase()
    case 'ni_category':
      return value.replace(/[^A-Za-z]/g, '').toUpperCase()
    case 'late_grace_minutes':
      return value.replace(/\D/g, '')
    case 'position':
    case 'department':
    case 'address_line1':
    case 'address_line2':
      return value.replace(/[<>]/g, '')
    default:
      return value
  }
}
