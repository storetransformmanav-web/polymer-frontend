import { z } from 'zod'
import {
  maybeFlag,
  maybeNum,
  maybeWord,
  num,
  readWriteMessage,
  word,
  words,
} from './payrollFields.ts'

/**
 * HRMS → Payroll → payslips (`/hr/payroll/payslips…`, `/hr/payroll/employees/{ref}/payslips`,
 * `PUT /hr/employees/{ref}`).
 *
 * HR types the amounts; the backend adds them up and works out the net pay — nothing is
 * calculated here. Every answer is read leniently (a missing number is 0, a missing word is
 * empty, a missing `can_*` is "unknown", so the button shows and the backend decides) so a
 * differently spelt field can never blank the screen or turn a saved change into an error.
 */

export interface PayslipLineInput {
  label: string
  amount: number
}

/** The body of `PUT /hr/payroll/payslips/{ref}`: every key is optional ("send only what changes"). */
export interface PayslipSaveBody {
  income_tax?: number | null
  national_insurance?: number | null
  pension?: number | null
  /** The "Totals since April" figures, under the names the backend sends them. */
  opening?: Record<string, number | null>
  note?: string | null
  other_payments?: PayslipLineInput[]
  other_deductions?: PayslipLineInput[]
}

export const PAYMENT_METHODS = ['bank_transfer', 'cash', 'cheque', 'other'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

/** `POST /hr/payroll/payslips/pay`: one or many employees for one month. */
export interface PayslipPayBody {
  month: string
  employees: string[]
  paid_on?: string
  method?: PaymentMethod
  reference?: string
}

/** `POST /hr/payroll/payslips/reopen`. */
export interface PayslipReopenBody {
  month: string
  employee: string
  reason: string
}

/** `PUT /hr/employees/{ref}` (only the salary part is sent from the payroll screens). */
export interface EmployeeSalaryBody {
  salary?: number | null
  salary_type?: string
  /** The 1st of the month the change starts (`YYYY-MM-01`). */
  salary_from?: string
  salary_reason?: string
  tax_code?: string | null
  ni_category?: string | null
}

const lineSchema = z.object({
  key: word,
  label: word,
  detail: word,
  amount: num,
})

/**
 * A line HR saved (an extra payment or deduction). Read strictly: the edit form sends the whole
 * list back, so a line it could not read would be lost — the payslip then fails to load and the
 * form is not offered.
 */
const savedAmount = z.union([
  z.number(),
  z
    .string()
    .regex(/^\s*-?\d+(\.\d+)?\s*$/)
    .transform(Number),
])
const inputLineSchema = z.object({ label: word, amount: savedAmount })

/** A list of lines; an entry that is not an object is left out, never failing the payslip. */
function lines<T extends z.ZodType>(schema: T) {
  return z
    .array(z.unknown())
    .nullish()
    .transform((list) =>
      (list ?? []).flatMap((item) => {
        const parsed = schema.safeParse(item)
        return parsed.success ? [parsed.data as z.output<T>] : []
      }),
    )
    .catch([])
}

const payslipSchema = z.object({
  employee: z
    .object({
      user_id: word,
      employee_code: word,
      full_name: word,
    })
    .nullish()
    .transform((value) => value ?? null)
    .catch(null),
  month: word,
  month_label: word,
  /** `salary_only`, `to_confirm`, `ready` or `paid`. */
  stage: word,
  salary_text: word,
  /** `pending` or `paid`. */
  status: word,
  status_label: word,
  pay: z
    .object({
      tax_code: word,
      ni_number: word,
      ni_category: word,
      salary_text: word,
      payments: lines(lineSchema),
      deductions: lines(lineSchema),
      // What the backend would use for an empty Tax, NI or pension box.
      income_tax_automatic: z.unknown().optional(),
      national_insurance_automatic: z.unknown().optional(),
      pension_automatic: z.unknown().optional(),
      // Their shapes are not documented: shown as they come (see `utils/payslipDetails.ts`).
      address: z.unknown().optional(),
      period: z.unknown().optional(),
      company: z.unknown().optional(),
      taxable_gross_pay: z.unknown().optional(),
      taxable_gross_pay_text: z.unknown().optional(),
      employer_ni: z.unknown().optional(),
      employer_ni_text: z.unknown().optional(),
      employer_pension: z.unknown().optional(),
      employer_pension_text: z.unknown().optional(),
      year_to_date: z.unknown().optional(),
      gross_pay: num,
      total_deductions: num,
      net_pay: num,
      gross_pay_text: word,
      total_deductions_text: word,
      net_pay_text: word,
    })
    .nullish()
    .transform((value) => value ?? null)
    .catch(null),
  // What HR saved; strict where the edit form writes it back (see `inputLineSchema`).
  amounts: z
    .object({
      income_tax: maybeNum,
      national_insurance: maybeNum,
      pension: maybeNum,
      opening: z.unknown().optional(),
      note: maybeWord,
      other_payments: z
        .array(inputLineSchema)
        .nullish()
        .transform((value) => value ?? []),
      other_deductions: z
        .array(inputLineSchema)
        .nullish()
        .transform((value) => value ?? []),
    })
    .nullish()
    .transform((value) => value ?? null),
  problem: word,
  warnings: words,
  can_edit: maybeFlag,
  can_pay: maybeFlag,
  can_reopen: maybeFlag,
  paid_on: maybeWord,
  payment_method: word,
  payment_reference: word,
  paid_by: word,
  paid_at: maybeWord,
  updated_by: word,
  updated_at: maybeWord,
})

export type Payslip = z.infer<typeof payslipSchema>
export type PayslipLine = z.infer<typeof lineSchema>

/** `GET` and `PUT /hr/payroll/payslips/{ref}`: `{ message, payslip }`. */
export const payslipResponseSchema = z.object({
  message: word,
  payslip: payslipSchema.nullish().transform((value) => value ?? null),
})
export type PayslipAnswer = z.infer<typeof payslipResponseSchema>

/**
 * The answer of `PUT /hr/payroll/payslips/{ref}`. The change is already saved when it arrives, so
 * an answer that can't be read gives just its message — never an error that would make HR save
 * the same amounts again.
 */
export function readPayslipSave(data: unknown): PayslipAnswer {
  const parsed = payslipResponseSchema.safeParse(data)
  return parsed.success ? parsed.data : { ...readWriteMessage(data), payslip: null }
}

/** The answers of the writes that carry nothing but a message (pay, reopen, salary). */
export interface PayslipMessage {
  message: string
}

/** Read leniently: an empty or unexpected answer to an accepted write is still a success. */
export const readPayslipMessage = (data: unknown): PayslipMessage =>
  readWriteMessage(data)

const yearItemSchema = z.object({
  month: word,
  month_label: word,
  status: word,
  status_label: word,
  net_pay: maybeNum,
  net_pay_text: word,
  gross_pay_text: word,
  paid_on: maybeWord,
})

/** `GET /hr/payroll/employees/{ref}/payslips?year=`: the shape is not documented, so it is read leniently. */
export const payslipYearResponseSchema = z.object({
  message: word,
  year: num,
  items: lines(yearItemSchema),
})
export type PayslipYear = z.infer<typeof payslipYearResponseSchema>
export type PayslipYearItem = z.infer<typeof yearItemSchema>
