/**
 * UK checks for the fields of a user's profile (`PUT /users/{user_id}`), shared by the edit mode
 * and the small pencils. Each check returns the reason a value can't be saved, or null. An empty
 * value is fine for every field except the first name and the email (the update API marks none
 * required, and a box emptied on purpose clears it). The backend still has the last word.
 *
 * `normalizeField` turns an accepted value into the form it is sent in (a postcode in capitals
 * with one space, an NI number in capitals without spaces…), so "sw1a1aa" saves as "SW1A 1AA".
 */
import { validateEmail, validateFirstName } from './userEdit.ts'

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

/** A UK postcode (outward + inward code), or the special GIR 0AA. */
const POSTCODE =
  /^(?:GIR ?0AA|[A-PR-UWYZ](?:\d[A-HJKPSTUW\d]?|[A-HK-Y]\d[ABEHMNPRV-Y\d]?) ?\d[ABD-HJLNP-UW-Z]{2})$/i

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

/** The digits of a phone number written with spaces, brackets, dashes or dots. */
const phoneDigits = (value: string) => value.replace(/[\s().-]/g, '')

/** A UK phone number turned into its national form (0 + 9 or 10 digits), or null. */
function nationalPhone(value: string): string | null {
  const compact = phoneDigits(value)
  let national: string
  if (/^\+44\d+$/.test(compact)) national = `0${compact.slice(3).replace(/^0/, '')}`
  else if (/^0044\d+$/.test(compact)) national = `0${compact.slice(4).replace(/^0/, '')}`
  else if (/^0\d+$/.test(compact)) national = compact
  else return null
  // 01, 02, 03, 05, 07, 08 and 09 are numbers people can be called on; 04 and 06 aren't used.
  return /^0[1235789]\d{8,9}$/.test(national) ? national : null
}

/** A UK phone number as it is saved: +44 7700 900123 style, kept readable. */
function formatPhone(value: string): string {
  const national = nationalPhone(value)
  if (!national) return value.trim()
  const rest = national.slice(1)
  // Mobiles (07…) and most numbers read as 4 + 6; London (020) and others as 2 + 4 + 4.
  return /^2\d{9}$/.test(rest)
    ? `+44 ${rest.slice(0, 2)} ${rest.slice(2, 6)} ${rest.slice(6)}`
    : `+44 ${rest.slice(0, 4)} ${rest.slice(4)}`
}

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
  if (field === 'email') return validateEmail(value) ?? tooLong(field, value)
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
      if (!/^[+\d\s().-]+$/.test(value)) {
        return 'Use digits only, e.g. 07700 900123 or +44 7700 900123'
      }
      return nationalPhone(value)
        ? null
        : 'Enter a UK phone number, e.g. 07700 900123 or +44 20 7946 0958'

    case 'postcode':
      return POSTCODE.test(value.replace(/\s+/g, ' '))
        ? null
        : 'Enter a UK postcode, e.g. SW1A 1AA'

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
      return value.toLowerCase()
    case 'phone':
    case 'emergency_phone':
      return formatPhone(value)
    case 'postcode': {
      const compact = value.replace(/\s+/g, '').toUpperCase()
      return compact.length > 3 ? `${compact.slice(0, -3)} ${compact.slice(-3)}` : compact
    }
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
  phone: 'e.g. 07700 900123',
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
  emergency_phone: 'e.g. 07700 900123',
}

/** A security PIN: 4 or 6 digits, as on Add user. */
export function validateSecurityPin(raw: string): string | null {
  const value = raw.trim()
  if (value === '') return 'Enter a PIN'
  if (!/^\d+$/.test(value)) return 'Use digits only'
  if (value.length !== 4 && value.length !== 6) return 'Use 4 or 6 digits'
  return null
}
