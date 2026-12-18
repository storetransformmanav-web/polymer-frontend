import { z } from 'zod'

/**
 * The field readers shared by the payroll answers (`payroll.ts`, `payslips.ts`).
 *
 * Every one is lenient and never fails: a number may come as text ("1819.74", as the backend sends
 * some money), a word as a number (an employee code), and anything of an unexpected kind is read
 * as missing. One oddly typed field must never blank a payslip or the payroll list, and a write
 * the server has already applied must never come back as an error.
 */

/** A number, or a number written as text; null for anything else. */
export function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const number = Number(value.trim())
    return Number.isFinite(number) ? number : null
  }
  return null
}

const numberLike = z.union([z.number(), z.string()]).nullish()
const wordLike = z.union([z.string(), z.number()]).nullish()

/** A number; 0 when missing or unreadable. */
export const num = numberLike.transform((value) => toNumber(value) ?? 0).catch(0)

/** A number; null when missing or unreadable. */
export const maybeNum = numberLike.transform((value) => toNumber(value)).catch(null)

/** Text; '' when missing. */
export const word = wordLike
  .transform((value) => (value === null || value === undefined ? '' : String(value)))
  .catch('')

/** Text; null when missing or empty. */
export const maybeWord = wordLike
  .transform((value) =>
    value === null || value === undefined || value === '' ? null : String(value),
  )
  .catch(null)

/** Yes / no; false when missing. */
export const flag = z
  .boolean()
  .nullish()
  .transform((value) => value ?? false)
  .catch(false)

/** Yes / no / not said (null). */
export const maybeFlag = z
  .boolean()
  .nullish()
  .transform((value) => value ?? null)
  .catch(null)

/** A list of lines of text; anything in it that is not text is left out. */
export const words = z
  .array(z.unknown())
  .nullish()
  .transform((list) =>
    (list ?? []).filter((item): item is string => typeof item === 'string'),
  )
  .catch([])

export const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

export const text = (value: unknown) => (typeof value === 'string' ? value : '')

/**
 * The `message` of a write's answer, wherever it sits (top level or in `result`). An empty or
 * unexpected answer is '' — the server accepted the change, so it is never turned into an error.
 */
export function readWriteMessage(data: unknown): { message: string } {
  const top = record(data)
  return { message: text(top.message) || text(record(top.result).message) }
}
