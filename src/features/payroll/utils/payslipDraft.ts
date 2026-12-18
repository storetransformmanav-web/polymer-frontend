import { detailText, record } from './payslipDetails.ts'
import { moneyError, parseMoney } from './money.ts'
import type {
  Payslip,
  PayslipLineInput,
  PayslipSaveBody,
} from '../../../lib/api/payslips.ts'

/** The single amounts the payslip takes, in the order they are shown. */
export const PAYSLIP_AMOUNTS = [
  ['income_tax', 'Income tax (PAYE)'],
  ['national_insurance', 'National Insurance'],
  ['pension', 'Pension'],
] as const

/** An empty box is a saved `null`: the backend then works the amount out by itself. */
export type PayslipAmountKey = (typeof PAYSLIP_AMOUNTS)[number][0]

const ALL_KEYS: PayslipAmountKey[] = PAYSLIP_AMOUNTS.map(([key]) => key)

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
  /** "Totals since April": only the boxes the backend sends. */
  opening: Record<string, string>
  /** A list is only sent once it has been touched: it replaces the saved one. */
  paymentsTouched: boolean
  deductionsTouched: boolean
}

const text = (value: number | null | undefined) => (value == null ? '' : String(value))

/**
 * Starts from what HR saved (`amounts` of `GET /hr/payroll/payslips/{ref}`). A box with nothing
 * saved stays empty, so a figure the backend works out is never turned into a typed one.
 */
export function startPayslipDraft(payslip?: Payslip | null): PayslipDraft {
  const amounts = {} as Record<PayslipAmountKey, string>
  const saved = payslip?.amounts ?? null
  for (const key of ALL_KEYS) amounts[key] = text(saved?.[key])
  const opening: Record<string, string> = {}
  for (const [key, value] of Object.entries(record(saved?.opening))) {
    opening[key] = detailText(value)
  }
  const lineDrafts = (items: { label: string; amount: number }[]): PayslipLineDraft[] =>
    items.map((item) => ({ label: item.label, amount: String(item.amount) }))
  return {
    amounts,
    note: saved?.note ?? '',
    otherPayments: lineDrafts(saved?.other_payments ?? []),
    otherDeductions: lineDrafts(saved?.other_deductions ?? []),
    opening,
    paymentsTouched: false,
    deductionsTouched: false,
  }
}

export interface PayslipLineError {
  label?: string
  amount?: string
}

export interface PayslipErrors {
  amounts: Partial<Record<PayslipAmountKey, string>>
  /** The first extra line with a problem, in words ("Other payments, line 2: …"); null when none. */
  lines: string | null
  /** Each extra payment's own problems, by its place in the list. */
  payments: PayslipLineError[]
  /** Each extra deduction's own problems, by its place in the list. */
  deductions: PayslipLineError[]
  opening: string | null
  note: string | null
}

const AMOUNT_RULES = { min: 'zero', max: PAYSLIP_AMOUNT_MAX } as const
/** An extra payment or deduction of £0 changes nothing, so a line needs more than 0. */
const LINE_RULES = { min: 'positive', max: PAYSLIP_AMOUNT_MAX } as const

/** Whether two boxes hold the same amount ("120.5" and "120.50" do). */
function sameAmount(a: string, b: string): boolean {
  const left = parseMoney(a)
  const right = parseMoney(b)
  if (left === null || right === null) return left === right
  if (Number.isNaN(left) || Number.isNaN(right)) return a.trim() === b.trim()
  return left === right
}

function lineError(line: PayslipLineDraft): PayslipLineError | null {
  const named = line.label.trim() !== ''
  const typed = line.amount.trim() !== ''
  // A row left blank is not a line: it is never sent.
  if (!named && !typed) return null
  const error: PayslipLineError = {}
  if (!named) error.label = 'Give this line a name, e.g. Bonus.'
  else if (line.label.trim().length > PAYSLIP_LABEL_MAX)
    error.label = `Keep the name to ${PAYSLIP_LABEL_MAX} characters.`
  const amount = moneyError(line.amount, {
    ...LINE_RULES,
    required: 'Enter the amount for this line.',
  })
  if (amount) error.amount = amount
  return error.label || error.amount ? error : null
}

function linesErrors(
  lines: PayslipLineDraft[],
  title: string,
): { each: PayslipLineError[]; first: string | null } {
  let first: string | null = null
  const each = lines.map((line, index) => {
    const error = lineError(line) ?? {}
    const reason = error.label ?? error.amount
    if (reason && first === null) first = `${title}, line ${index + 1}: ${reason}`
    return error
  })
  return { each, first }
}

/**
 * The reasons the draft can't be saved. Given the draft it started from, only what would be sent
 * is checked — a changed amount, a list that was changed — so a figure already saved can never
 * block saving something else.
 */
export function validatePayslipDraft(
  draft: PayslipDraft,
  start?: PayslipDraft,
): PayslipErrors {
  const errors: PayslipErrors = {
    amounts: {},
    lines: null,
    payments: draft.otherPayments.map(() => ({})),
    deductions: draft.otherDeductions.map(() => ({})),
    opening: null,
    note: null,
  }
  for (const key of ALL_KEYS) {
    if (start && sameAmount(start.amounts[key], draft.amounts[key])) continue
    const reason = moneyError(draft.amounts[key], AMOUNT_RULES)
    if (reason) errors.amounts[key] = reason
  }
  const openingChanged =
    !start ||
    Object.keys(draft.opening).some(
      (key) => !sameAmount(start.opening[key] ?? '', draft.opening[key]),
    )
  if (openingChanged) {
    for (const typed of Object.values(draft.opening)) {
      const reason = moneyError(typed, AMOUNT_RULES)
      if (reason) {
        errors.opening = `Totals since April: ${reason}`
        break
      }
    }
  }
  if (draft.note.length > PAYSLIP_NOTE_MAX) {
    errors.note = `Keep the note to ${PAYSLIP_NOTE_MAX} characters.`
  }
  const firsts: (string | null)[] = []
  if (!start || listChanged(start, draft, 'payments')) {
    const payments = linesErrors(draft.otherPayments, 'Other payments')
    errors.payments = payments.each
    firsts.push(payments.first)
  }
  if (!start || listChanged(start, draft, 'deductions')) {
    const deductions = linesErrors(draft.otherDeductions, 'Other deductions')
    errors.deductions = deductions.each
    firsts.push(deductions.first)
  }
  errors.lines = firsts.find((first) => first !== null) ?? null
  return errors
}

export function hasPayslipErrors(errors: PayslipErrors): boolean {
  return (
    Object.keys(errors.amounts).length > 0 ||
    errors.lines !== null ||
    errors.opening !== null ||
    errors.note !== null
  )
}

function toLines(drafts: PayslipLineDraft[]): PayslipLineInput[] {
  return drafts
    .filter((line) => line.label.trim() !== '')
    .map((line) => ({ label: line.label.trim(), amount: parseMoney(line.amount) ?? 0 }))
}

/** Whether a list was touched and now holds something other than what was saved. */
function listChanged(
  start: PayslipDraft,
  draft: PayslipDraft,
  which: 'payments' | 'deductions',
): boolean {
  const touched = which === 'payments' ? draft.paymentsTouched : draft.deductionsTouched
  if (!touched) return false
  const before = which === 'payments' ? start.otherPayments : start.otherDeductions
  const after = which === 'payments' ? draft.otherPayments : draft.otherDeductions
  // Rows left blank are never sent, so adding and removing one changes nothing.
  const kept = (lines: PayslipLineDraft[]) =>
    lines.filter((line) => line.label.trim() !== '' || line.amount.trim() !== '')
  const a = kept(before)
  const b = kept(after)
  return (
    a.length !== b.length ||
    a.some(
      (line, index) =>
        line.label.trim() !== b[index].label.trim() ||
        !sameAmount(line.amount, b[index].amount),
    )
  )
}

/**
 * The smallest body: only an amount or note that changed, and a list only once it was changed
 * (it replaces the saved list, so it is then sent whole).
 */
export function buildPayslipBody(
  start: PayslipDraft,
  draft: PayslipDraft,
): PayslipSaveBody {
  const body: PayslipSaveBody = {}
  for (const key of ALL_KEYS) {
    if (!sameAmount(draft.amounts[key], start.amounts[key])) {
      body[key] = parseMoney(draft.amounts[key])
    }
  }
  const openingKeys = Object.keys(draft.opening)
  if (
    openingKeys.some((key) => !sameAmount(draft.opening[key], start.opening[key] ?? ''))
  ) {
    body.opening = Object.fromEntries(
      openingKeys.map((key) => [key, parseMoney(draft.opening[key])]),
    )
  }
  if (draft.note.trim() !== start.note.trim()) {
    body.note = draft.note.trim() === '' ? null : draft.note.trim()
  }
  if (listChanged(start, draft, 'payments'))
    body.other_payments = toLines(draft.otherPayments)
  if (listChanged(start, draft, 'deductions'))
    body.other_deductions = toLines(draft.otherDeductions)
  return body
}
