/**
 * The checks behind the card window of Add order (it opens for a pending payment).
 *
 * The create-order API has no card fields and no card is charged, so only a `CardSummary`
 * (never the full number or the security code) is ever kept, and none of it is sent.
 */

/** What is kept once the window is saved — enough to show which card was entered. */
export interface CardSummary {
  holder: string
  last4: string
  /** "MM/YY" */
  expiry: string
}

export interface CardForm {
  holder: string
  number: string
  expiry: string
  cvv: string
}

export type CardErrors = Partial<Record<keyof CardForm, string>>

export const blankCardForm = (): CardForm => ({
  holder: '',
  number: '',
  expiry: '',
  cvv: '',
})

const digits = (value: string) => value.replace(/\D/g, '')

/** Groups the digits in fours as they are typed (at most 19 digits). */
export function formatCardNumber(value: string): string {
  return digits(value)
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, '$1 ')
}

/** Adds the slash as the expiry is typed: "1228" → "12/28". */
export function formatExpiry(value: string): string {
  const typed = digits(value).slice(0, 4)
  return typed.length > 2 ? `${typed.slice(0, 2)}/${typed.slice(2)}` : typed
}

/** The Luhn check every real card number passes (it catches mistyped digits). */
function passesLuhn(number: string): boolean {
  let sum = 0
  for (let index = 0; index < number.length; index += 1) {
    let digit = Number(number[number.length - 1 - index])
    if (index % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
  }
  return sum % 10 === 0
}

export function validateCard(form: CardForm, now: Date = new Date()): CardErrors {
  const errors: CardErrors = {}
  if (!form.holder.trim()) errors.holder = 'Enter the name on the card.'

  const number = digits(form.number)
  if (number.length < 13 || number.length > 19 || !passesLuhn(number)) {
    errors.number = 'Enter a valid card number.'
  }

  const expiry = /^(\d{2})\/(\d{2})$/.exec(form.expiry)
  const month = expiry ? Number(expiry[1]) : 0
  if (!expiry || month < 1 || month > 12) {
    errors.expiry = 'Use the form MM/YY.'
  } else {
    // A card is good to the end of its expiry month.
    const firstDayAfter = new Date(2000 + Number(expiry[2]), month, 1)
    if (firstDayAfter <= now) errors.expiry = 'This card has expired.'
  }

  if (!/^\d{3,4}$/.test(form.cvv)) {
    errors.cvv = 'Enter the 3 or 4-digit security code.'
  }
  return errors
}

/** Everything that may be kept from a checked form. */
export function cardSummary(form: CardForm): CardSummary {
  return {
    holder: form.holder.trim(),
    last4: digits(form.number).slice(-4),
    expiry: form.expiry,
  }
}

export const cardLabel = (card: CardSummary) => `Card ending ${card.last4}`
