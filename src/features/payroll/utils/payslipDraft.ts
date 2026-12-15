import type { PayrollRow } from '../../../lib/api/payroll.ts'
import type {
  Payslip,
  PayslipLineInput,
  PayslipSaveBody,
} from '../../../lib/api/payslips.ts'

/** The four single amounts the payslip takes, in the order they are shown. */
export const PAYSLIP_AMOUNTS = [
  ['income_tax', 'Income tax (PAYE)'],
  ['national_insurance', 'National Insurance'],
  ['pension', 'Pension'],
  ['student_loan', 'Student loan'],
] as const

/** Absence is its own box: empty means the backend works it out by itself. */
export type PayslipAmountKey = (typeof PAYSLIP_AMOUNTS)[number][0] | 'absence_deduction'

const ALL_KEYS: PayslipAmountKey[] = [
  ...PAYSLIP_AMOUNTS.map(([key]) => key),
  'absence_deduction',
]

export const PAYSLIP_NOTE_MAX = 500
export const PAYSLIP_LABEL_MAX = 100
export const PAYSLIP_AMOUNT_MAX = 100_000_000
export const PAYSLIP_LINES_MAX = 20

export interface PayslipLineDraft {
  label: string
  amount: string
}

export interface PayslipDraft {
  amounts: Record<PayslipAmountKey, string>
  note: string
  otherPayments: PayslipLineDraft[]
  otherDeductions: PayslipLineDraft[]
  /** A list is only sent once it has been touched: it replaces the saved one. */
  paymentsTouched: boolean
  deductionsTouched: boolean
}

const text = (value: number | null | undefined) => (value == null ? '' : String(value))

/**
 * Starts from what HR saved (`amounts` of `GET /hr/payroll/payslips/{ref}`); when that answer is
 * not there, from what the list row already shows for each known line.
 */
export function startPayslipDraft(
  row: PayrollRow,
  payslip?: Payslip | null,
): PayslipDraft {
  const amounts = {} as Record<PayslipAmountKey, string>
  const saved = payslip?.amounts ?? null
  const lines = row.pay?.lines ?? []
  for (const key of ALL_KEYS) {
    if (saved) amounts[key] = text(saved[key])
    else {
      const line =
        key === 'absence_deduction' ? undefined : lines.find((l) => l.key === key)
      amounts[key] = line ? String(Math.abs(line.amount)) : ''
    }
  }
  const lineDrafts = (items: { label: string; amount: number }[]): PayslipLineDraft[] =>
    items.map((item) => ({ label: item.label, amount: String(item.amount) }))
  return {
    amounts,
    note: saved?.note ?? '',
    otherPayments: lineDrafts(saved?.other_payments ?? []),
    otherDeductions: lineDrafts(saved?.other_deductions ?? []),
    paymentsTouched: false,
    deductionsTouched: false,
  }
}

function parseAmount(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed === '') return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : Number.NaN
}

function validAmount(value: number | null): boolean {
  return value === null || (value >= 0 && value <= PAYSLIP_AMOUNT_MAX)
}

export interface PayslipErrors {
  amounts: Partial<Record<PayslipAmountKey, string>>
  lines: string | null
  note: string | null
}

export function validatePayslipDraft(draft: PayslipDraft): PayslipErrors {
  const errors: PayslipErrors = { amounts: {}, lines: null, note: null }
  for (const key of ALL_KEYS) {
    const value = parseAmount(draft.amounts[key])
    if (Number.isNaN(value) || !validAmount(value)) {
      errors.amounts[key] = 'Enter an amount of 0 or more.'
    }
  }
  if (draft.note.length > PAYSLIP_NOTE_MAX) {
    errors.note = `Keep the note to ${PAYSLIP_NOTE_MAX} characters.`
  }
  for (const line of [...draft.otherPayments, ...draft.otherDeductions]) {
    const amount = parseAmount(line.amount)
    const named = line.label.trim() !== ''
    if (!named && amount === null) continue
    if (!named) {
      errors.lines = 'Give every extra payment and deduction a name.'
    } else if (amount === null || Number.isNaN(amount) || !validAmount(amount)) {
      errors.lines = 'Give every extra payment and deduction an amount of 0 or more.'
    }
  }
  return errors
}

export function hasPayslipErrors(errors: PayslipErrors): boolean {
  return (
    Object.keys(errors.amounts).length > 0 ||
    errors.lines !== null ||
    errors.note !== null
  )
}

function toLines(drafts: PayslipLineDraft[]): PayslipLineInput[] {
  return drafts
    .filter((line) => line.label.trim() !== '')
    .map((line) => ({ label: line.label.trim(), amount: parseAmount(line.amount) ?? 0 }))
}

/** The smallest body: only an amount or note that changed, a list only once it was touched. */
export function buildPayslipBody(
  start: PayslipDraft,
  draft: PayslipDraft,
): PayslipSaveBody {
  const body: PayslipSaveBody = {}
  for (const key of ALL_KEYS) {
    if (draft.amounts[key].trim() !== start.amounts[key].trim()) {
      body[key] = parseAmount(draft.amounts[key])
    }
  }
  if (draft.note.trim() !== start.note.trim()) {
    body.note = draft.note.trim() === '' ? null : draft.note.trim()
  }
  if (draft.paymentsTouched) body.other_payments = toLines(draft.otherPayments)
  if (draft.deductionsTouched) body.other_deductions = toLines(draft.otherDeductions)
  return body
}
