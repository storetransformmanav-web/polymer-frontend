/**
 * Reusable checks for UK contact details: phone number, email address and postcode.
 *
 * Each value has four small functions:
 * - `isValid…(value)`  → `true` / `false`
 * - `…Error(value)`    → a field-specific message for the person, or `null` when it is valid
 * - `normalize…(value)` → the value in its one stored form (or `null` when it isn't valid)
 * - and, for the phone, `ukPhoneKind` to say what sort of number it is
 *
 * Leading and trailing whitespace is always ignored. The checks parse the value step by step
 * (separators, international prefix, number ranges; email parts and labels; postcode outward and
 * inward codes) rather than relying on one large pattern. The backend still has the last word.
 */

// --- Phone -------------------------------------------------------------------------------------

/** What sort of UK number a valid phone value is. */
export type UkPhoneKind = 'mobile' | 'landline' | 'non-geographic'

/**
 * Digits, optionally led by `+`, with single spaces or hyphens allowed only *between* digits:
 * "07123 456789", "0207-946-0000", "+44 7123 456789". No brackets, dots or doubled separators.
 */
const PHONE_SHAPE = /^\+?\d+(?:[ -]\d+)*$/

/** UK mobiles: 071–075 and 077–079 (11 digits), and 07624 (Isle of Man). 070 and 076 are not mobiles. */
const MOBILE = /^07(?:[1-57-9]\d{8}|624\d{6})$/
/** Geographic numbers: 01 (10 or 11 digits) and 02 (020, 023, 024, 028, 029 — 11 digits). */
const LANDLINE = /^(?:01\d{8,9}|02[03489]\d{8})$/
/** Non-geographic: 03, 05 (VoIP / corporate), 08 (0800 / 0808 may have 10 digits) and 09. */
const NON_GEOGRAPHIC = /^(?:03\d{9}|05\d{9}|080[08]\d{6,7}|08[47]\d{8}|09\d{9})$/

/**
 * The UK national form of a phone value (`0` + 9 or 10 digits) once its separators and
 * international prefix are taken off, or null when its shape is wrong. `+44` and `0044` become
 * `0`; a `0` written after the country code ("+44 07…") is not allowed, because it is not dialled.
 */
function toNationalDigits(value: string): string | null {
  const trimmed = value.trim()
  if (!PHONE_SHAPE.test(trimmed)) return null
  const digits = trimmed.replace(/[ -]/g, '')

  let rest: string
  if (digits.startsWith('+')) {
    if (!digits.startsWith('+44')) return null
    rest = digits.slice(3)
  } else if (digits.startsWith('0044')) {
    rest = digits.slice(4)
  } else if (digits.startsWith('0')) {
    return digits
  } else {
    return null
  }
  if (rest.startsWith('0')) return null
  return `0${rest}`
}

/** What sort of UK number the value is, or null when it isn't a valid UK number. */
export function ukPhoneKind(value: string): UkPhoneKind | null {
  const national = toNationalDigits(value)
  if (!national) return null
  if (MOBILE.test(national)) return 'mobile'
  if (LANDLINE.test(national)) return 'landline'
  if (NON_GEOGRAPHIC.test(national)) return 'non-geographic'
  return null
}

/** True for a valid UK mobile, landline or non-geographic number in any accepted format. */
export function isValidUkPhone(value: string): boolean {
  return ukPhoneKind(value) !== null
}

/** Why the value is not a valid UK phone number, or null when it is. */
export function ukPhoneError(value: string): string | null {
  const trimmed = value.trim()
  if (trimmed === '') return 'Enter a phone number'
  if (/[^\d +-]/.test(trimmed)) {
    return 'Use digits only (spaces and hyphens are fine), e.g. 07123 456789'
  }
  if (!PHONE_SHAPE.test(trimmed)) {
    return 'Spaces and hyphens can only go between digits, and + only at the start'
  }
  const digits = trimmed.replace(/[ -]/g, '')
  if (digits.startsWith('+') && !digits.startsWith('+44')) {
    return 'Enter a UK number: the country code must be +44'
  }
  if (!digits.startsWith('+') && !digits.startsWith('0')) {
    return 'Start with 0, +44 or 0044, e.g. 07123 456789'
  }
  const national = toNationalDigits(trimmed)
  if (!national) return 'Leave out the 0 after the country code, e.g. +44 7123 456789'
  if (national.length < 10) return 'This number is too short for a UK number'
  if (national.length > 11) return 'This number is too long for a UK number'
  if (ukPhoneKind(trimmed) === null) {
    return national.startsWith('07')
      ? 'This is not a UK mobile number (mobiles start 071–075 or 077–079)'
      : 'This UK number does not start with a valid area or service code'
  }
  return null
}

/** A valid UK number in its stored, international form (`+447123456789`), or null. */
export function normalizeUkPhone(value: string): string | null {
  if (!isValidUkPhone(value)) return null
  const national = toNationalDigits(value) as string
  return `+44${national.slice(1)}`
}

/**
 * A valid UK number written the usual UK way, for showing in a box: "07123 456789",
 * "020 7946 0000", "0800 123 4567", "01632 960961". Anything that isn't a valid UK number is
 * returned as it is, so a half-typed value is never changed under the person typing it.
 */
export function formatUkPhone(value: string): string {
  if (!isValidUkPhone(value)) return value
  const n = toNationalDigits(value) as string
  if (n.length !== 11) return n.length === 10 ? `${n.slice(0, 5)} ${n.slice(5)}` : n
  if (n.startsWith('02')) return `${n.slice(0, 3)} ${n.slice(3, 7)} ${n.slice(7)}`
  if (/^0[389]/.test(n)) return `${n.slice(0, 4)} ${n.slice(4, 7)} ${n.slice(7)}`
  return `${n.slice(0, 5)} ${n.slice(5)}`
}

// --- Email -------------------------------------------------------------------------------------

/** The characters an unquoted email username may hold (RFC 5322 "atext", plus the dot). */
const LOCAL_CHARS = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~.-]+$/
/** One domain label: letters, digits and hyphens, not starting or ending with a hyphen. */
const DOMAIN_LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/
/** The extension (top-level domain): letters only, at least two. */
const EXTENSION = /^[A-Za-z]{2,63}$/

/** The parts of an email, or null when it does not have exactly one @ with text on both sides. */
function emailParts(value: string): { local: string; domain: string } | null {
  const trimmed = value.trim()
  const at = trimmed.indexOf('@')
  if (at <= 0 || at !== trimmed.lastIndexOf('@') || at === trimmed.length - 1) return null
  return { local: trimmed.slice(0, at), domain: trimmed.slice(at + 1) }
}

/** Why the value is not a valid email address, or null when it is. */
export function emailError(value: string): string | null {
  const trimmed = value.trim()
  if (trimmed === '') return 'Enter an email address'
  if (/\s/.test(trimmed)) return 'An email address cannot contain spaces'
  if (trimmed.length > 254) return 'This email address is too long'

  const atCount = trimmed.split('@').length - 1
  if (atCount === 0)
    return 'Add an @ between the name and the domain, e.g. jane@example.co.uk'
  if (atCount > 1) return 'An email address can only have one @'

  const parts = emailParts(trimmed)
  if (!parts) {
    return trimmed.startsWith('@')
      ? 'Add the name before the @, e.g. jane@example.co.uk'
      : 'Add the domain after the @, e.g. jane@example.co.uk'
  }
  const { local, domain } = parts

  if (local.length > 64) return 'The part before the @ is too long'
  if (!LOCAL_CHARS.test(local))
    return 'The part before the @ has a character that is not allowed'
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return 'The part before the @ cannot start or end with a dot, or have two dots together'
  }

  if (domain.length > 253) return 'The domain is too long'
  const labels = domain.split('.')
  if (labels.length < 2) return 'Add the domain extension, e.g. .com or .co.uk'
  if (labels.some((label) => label === '')) {
    return 'The domain cannot start or end with a dot, or have two dots together'
  }
  if (labels.some((label) => label.length > 63 || !DOMAIN_LABEL.test(label))) {
    return 'The domain can only use letters, digits and hyphens'
  }
  if (!EXTENSION.test(labels[labels.length - 1] as string)) {
    return 'The domain extension must be letters, e.g. .com or .co.uk'
  }
  return null
}

/** True for a well-formed email address (username, one @, domain and letter extension). */
export function isValidEmail(value: string): boolean {
  return emailError(value) === null
}

/** A valid email in its stored form (trimmed, domain in lower case), or null. */
export function normalizeEmail(value: string): string | null {
  if (!isValidEmail(value)) return null
  const { local, domain } = emailParts(value) as { local: string; domain: string }
  return `${local}@${domain.toLowerCase()}`
}

// --- Postcode ----------------------------------------------------------------------------------

/**
 * The outward code (area + district), in the six standard shapes — A9, A99, AA9, AA99, A9A,
 * AA9A — with the letters Royal Mail allows in each position: never Q, V or X first; never I, J
 * or Z second; a letter third (A9A) only from A–H, J, K, P, S, T, U, W; a letter fourth (AA9A)
 * only from A, B, E, H, M, N, P, R, V, W, X, Y.
 */
const OUTWARD =
  /^(?:[A-PR-UWYZ]\d{1,2}|[A-PR-UWYZ][A-HK-Y]\d{1,2}|[A-PR-UWYZ]\d[A-HJKPSTUW]|[A-PR-UWYZ][A-HK-Y]\d[ABEHMNPRV-Y])$/
/** The inward code (sector + unit): a digit then two letters, never C, I, K, M, O or V. */
const INWARD = /^\d[ABD-HJLNP-UW-Z]{2}$/

/** The postcode's outward and inward codes, upper-cased with every space taken out. */
function postcodeParts(value: string): { outward: string; inward: string } | null {
  const compact = value.trim().replace(/\s+/g, '').toUpperCase()
  if (compact.length < 5 || compact.length > 7) return null
  return { outward: compact.slice(0, -3), inward: compact.slice(-3) }
}

/** Why the value is not a valid UK postcode, or null when it is. */
export function ukPostcodeError(value: string): string | null {
  const trimmed = value.trim()
  if (trimmed === '') return 'Enter a postcode'
  if (/[^A-Za-z0-9\s]/.test(trimmed))
    return 'A postcode can only have letters, digits and a space'
  if (trimmed.replace(/\s+/g, ' ').split(' ').length > 2) {
    return 'A postcode has at most one space, e.g. SW1A 1AA'
  }
  const parts = postcodeParts(trimmed)
  if (!parts) return 'A UK postcode has 5 to 7 letters and digits, e.g. SW1A 1AA'
  const { outward, inward } = parts
  // The one non-standard postcode still in use (Girobank).
  if (outward === 'GIR' && inward === '0AA') return null
  // A space, if given, must sit between the outward and inward codes.
  const spaced = trimmed.split(/\s+/)
  if (spaced.length === 2 && (spaced[1] as string).length !== 3) {
    return 'The space goes before the last three characters, e.g. SW1A 1AA'
  }
  if (!OUTWARD.test(outward))
    return 'The first part of the postcode is not valid, e.g. SW1A or M1'
  if (!INWARD.test(inward))
    return 'The last part must be a digit then two letters, e.g. 1AA'
  return null
}

/** True for a correctly structured UK postcode, with or without its space, in any case. */
export function isValidUkPostcode(value: string): boolean {
  return ukPostcodeError(value) === null
}

/** A valid postcode in its stored form: capitals, one space before the inward code; else null. */
export function normalizeUkPostcode(value: string): string | null {
  if (!isValidUkPostcode(value)) return null
  const { outward, inward } = postcodeParts(value) as { outward: string; inward: string }
  return `${outward} ${inward}`
}
