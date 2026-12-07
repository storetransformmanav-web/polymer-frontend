import { describe, expect, it } from 'vitest'
import {
  emailError,
  isValidEmail,
  isValidUkPhone,
  isValidUkPostcode,
  normalizeEmail,
  normalizeUkPhone,
  normalizeUkPostcode,
  ukPhoneError,
  ukPhoneKind,
  ukPostcodeError,
} from './contactValidation.ts'
import { filterUkInput, normalizeUkField, validateUkField } from './ukValidation.ts'

describe('UK phone numbers', () => {
  it.each([
    ['07123456789', 'mobile'],
    ['07712 345678', 'mobile'],
    ['07123-456-789', 'mobile'],
    ['+447123456789', 'mobile'],
    ['+44 7123 456789', 'mobile'],
    ['00447123456789', 'mobile'],
    ['0044 7123 456 789', 'mobile'],
    ['07624 123456', 'mobile'],
    ['02079460000', 'landline'],
    ['020 7946 0000', 'landline'],
    ['029 2018 0000', 'landline'],
    ['0161 496 0000', 'landline'],
    ['01632 960000', 'landline'],
    ['016977 4000', 'landline'],
    ['+44 20 7946 0000', 'landline'],
    ['0300 123 4567', 'non-geographic'],
    ['0800 123 4567', 'non-geographic'],
    ['0800 123456', 'non-geographic'],
    ['0845 123 4567', 'non-geographic'],
    ['0909 876 5432', 'non-geographic'],
    ['  07123456789  ', 'mobile'],
  ])('accepts %s as a %s number', (value, kind) => {
    expect(isValidUkPhone(value)).toBe(true)
    expect(ukPhoneKind(value)).toBe(kind)
    expect(ukPhoneError(value)).toBeNull()
  })

  it.each([
    ['', 'Enter a phone number'],
    ['   ', 'Enter a phone number'],
    ['0712345678a', 'Use digits only'],
    ['(020) 7946 0000', 'Use digits only'],
    ['07123.456.789', 'Use digits only'],
    ['07123  456789', 'between digits'],
    ['-07123456789', 'between digits'],
    ['07123456789-', 'between digits'],
    ['07123--456789', 'between digits'],
    ['7123 456789', 'Start with 0, +44 or 0044'],
    ['+1 202 555 0123', 'country code must be +44'],
    ['+44 07123 456789', 'Leave out the 0'],
    ['0044 07123456789', 'Leave out the 0'],
    ['0712345678', 'not a UK mobile'],
    ['071234567890', 'too long'],
    ['0712345', 'too short'],
    ['07012345678', 'not a UK mobile'],
    ['07612345678', 'not a UK mobile'],
    ['02179460000', 'valid area or service code'],
    ['04123456789', 'valid area or service code'],
    ['06123456789', 'valid area or service code'],
    ['++447123456789', 'between digits'],
  ])('rejects %j', (value, message) => {
    expect(isValidUkPhone(value)).toBe(false)
    expect(ukPhoneError(value)).toContain(message)
  })

  it('stores a valid number with its country code and no separators', () => {
    expect(normalizeUkPhone('07123 456789')).toBe('+447123456789')
    expect(normalizeUkPhone('0044-7123-456789')).toBe('+447123456789')
    expect(normalizeUkPhone(' +44 20 7946 0000 ')).toBe('+442079460000')
    expect(normalizeUkPhone('07012345678')).toBeNull()
  })
})

describe('email addresses', () => {
  it.each([
    'jane@gmail.com',
    'jane.smith@outlook.com',
    'j.smith+crm@example.co.uk',
    'first_last@sub.example.co.uk',
    "o'brien@example.ie",
    'USER@EXAMPLE.COM',
    'a@b.io',
    '  jane@gmail.com  ',
    'name-with-dash@my-company.org',
  ])('accepts %s', (value) => {
    expect(isValidEmail(value)).toBe(true)
    expect(emailError(value)).toBeNull()
  })

  it.each([
    ['', 'Enter an email address'],
    ['jane.gmail.com', 'Add an @'],
    ['jane@@gmail.com', 'only have one @'],
    ['jane@gm@ail.com', 'only have one @'],
    ['@gmail.com', 'name before the @'],
    ['jane@', 'domain after the @'],
    ['jane smith@gmail.com', 'cannot contain spaces'],
    ['jane@gmail', 'domain extension'],
    ['jane@.gmail.com', 'cannot start or end with a dot'],
    ['jane@gmail..com', 'cannot start or end with a dot'],
    ['jane@gmail.com.', 'cannot start or end with a dot'],
    ['.jane@gmail.com', 'before the @ cannot start or end with a dot'],
    ['jane.@gmail.com', 'before the @ cannot start or end with a dot'],
    ['ja..ne@gmail.com', 'before the @ cannot start or end with a dot'],
    ['jane@-gmail.com', 'letters, digits and hyphens'],
    ['jane@gma_il.com', 'letters, digits and hyphens'],
    ['jane@gmail.c', 'extension must be letters'],
    ['jane@gmail.c0m', 'extension must be letters'],
    ['ja(ne)@gmail.com', 'character that is not allowed'],
    [`${'a'.repeat(65)}@gmail.com`, 'too long'],
    [`jane@${'a'.repeat(250)}.com`, 'too long'],
  ])('rejects %j', (value, message) => {
    expect(isValidEmail(value)).toBe(false)
    expect(emailError(value)).toContain(message)
  })

  it('stores a valid email trimmed, with the domain in lower case', () => {
    expect(normalizeEmail('  Jane.Smith@Example.CO.UK ')).toBe('Jane.Smith@example.co.uk')
    expect(normalizeEmail('not-an-email')).toBeNull()
  })
})

describe('UK postcodes', () => {
  it.each([
    ['M1 1AA', 'M1 1AA'],
    ['M60 1NW', 'M60 1NW'],
    ['CR2 6XH', 'CR2 6XH'],
    ['DN55 1PT', 'DN55 1PT'],
    ['W1A 1HQ', 'W1A 1HQ'],
    ['EC1A 1BB', 'EC1A 1BB'],
    ['SW1A 1AA', 'SW1A 1AA'],
    ['sw1a1aa', 'SW1A 1AA'],
    ['  sw1a   1aa  ', 'SW1A 1AA'],
    ['b338th', 'B33 8TH'],
    ['GIR 0AA', 'GIR 0AA'],
    ['gir0aa', 'GIR 0AA'],
  ])('accepts %j and stores it as %s', (value, stored) => {
    expect(isValidUkPostcode(value)).toBe(true)
    expect(ukPostcodeError(value)).toBeNull()
    expect(normalizeUkPostcode(value)).toBe(stored)
  })

  it.each([
    ['', 'Enter a postcode'],
    ['SW1A-1AA', 'letters, digits and a space'],
    ['SW1A 1A', 'before the last three'],
    ['SW1', '5 to 7'],
    ['SW1A1AAA', '5 to 7'],
    ['S W1A 1AA', 'at most one space'],
    ['SW 1A1AA', 'before the last three'],
    ['QW1A 1AA', 'first part'],
    ['VW1 1AA', 'first part'],
    ['XA1 1AA', 'first part'],
    ['AI1 1AA', 'first part'],
    ['A1I 1AA', 'first part'],
    ['AA1C 1AA', 'first part'],
    ['123 4AB', 'first part'],
    ['SW1A 1CA', 'digit then two letters'],
    ['SW1A 1AI', 'digit then two letters'],
    ['SW1A AAA', 'digit then two letters'],
  ])('rejects %j', (value, message) => {
    expect(isValidUkPostcode(value)).toBe(false)
    expect(ukPostcodeError(value)).toContain(message)
    expect(normalizeUkPostcode(value)).toBeNull()
  })
})

describe('the profile fields use these checks', () => {
  it('checks, cleans and stores the phone, email and postcode boxes', () => {
    expect(validateUkField('phone', '07123 456789')).toBeNull()
    expect(validateUkField('emergency_phone', '07012345678')).toContain('not a UK mobile')
    // An empty optional box is fine; an empty email is not.
    expect(validateUkField('phone', '')).toBeNull()
    expect(validateUkField('email', '')).toContain('Enter an email address')
    expect(validateUkField('postcode', 'sw1a1aa')).toBeNull()

    expect(filterUkInput('phone', '07a12(3)-45 6+7')).toBe('07123-45 67')
    expect(filterUkInput('phone', '+44 7123')).toBe('+44 7123')

    expect(normalizeUkField('phone', '07123 456789')).toBe('+447123456789')
    expect(normalizeUkField('postcode', 'sw1a1aa')).toBe('SW1A 1AA')
    expect(normalizeUkField('email', ' Jane@Gmail.COM ')).toBe('jane@gmail.com')
  })
})
