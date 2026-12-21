import { z } from 'zod'
import {
  flag,
  maybeNum,
  maybeWord,
  num,
  record,
  text,
  word,
  words,
} from './payrollFields.ts'
import { personName } from '../personName.ts'

/**
 * HRMS → Payroll: `GET /hr/payroll`, `GET /hr/payroll/export`, `GET` and `PUT /hr/payroll/settings`.
 *
 * The backend works out every figure (hours, days, pay and its working); nothing is calculated in
 * the app. Every answer is read leniently — a missing number is 0, a missing word is empty — so one
 * differently spelt field can never blank the page. Administrators only: anyone else gets a 403,
 * which the page shows as the backend's own message.
 */

/** A part of the answer that may be missing: read as if it were empty (every field has a default). */
function orEmpty<T extends z.ZodType>(schema: T) {
  // `.optional()` lets the key be missing altogether (Zod 4 refuses a missing key otherwise).
  return z
    .unknown()
    .optional()
    .transform((value) => {
      const parsed = schema.safeParse(value ?? {})
      return parsed.success
        ? (parsed.data as z.output<T>)
        : (schema.parse({}) as z.output<T>)
    })
}

/** A list shown as it comes; an entry that can't be read is left out. */
function list<T extends z.ZodType>(schema: T) {
  return z
    .array(z.unknown())
    .nullish()
    .transform((items) =>
      (items ?? []).flatMap((item) => {
        const parsed = schema.safeParse(item)
        return parsed.success ? [parsed.data as z.output<T>] : []
      }),
    )
    .catch([])
}

const periodSchema = z.object({
  kind: word,
  label: word,
  date_from: word,
  date_to: word,
  is_current: flag,
  previous: maybeWord,
  next: maybeWord,
})

const settingsSchema = z.object({
  ready: z
    .boolean()
    .nullish()
    .transform((value) => value ?? true)
    .catch(true),
  salaries_ready: z
    .boolean()
    .nullish()
    .transform((value) => value ?? true)
    .catch(true),
  overtime_rate: num,
  overtime_rate_text: word,
  currency: word,
  rules: words,
  updated_at: maybeWord,
  updated_by: maybeWord,
  // Office details and pension: the form is drawn from whatever keys these carry.
  company: z.unknown().optional(),
  pension: z.unknown().optional(),
})

const payLineSchema = z.object({
  key: word,
  label: word,
  detail: word,
  amount: num,
})

const paySchema = z.object({
  basic_pay: num,
  leave_pay: num,
  overtime_pay: num,
  deductions: num,
  total_pay: num,
  total_pay_text: word,
  net_pay: z.unknown().optional(),
  net_pay_text: z.unknown().optional(),
  lines: list(payLineSchema),
})

const employeeSchema = z.object({
  user_id: word,
  employee_code: word,
  full_name: word,
  initials: word,
  role: word,
  role_label: word,
  position: maybeWord,
  department: maybeWord,
  schedule: z
    .object({
      label: word,
      week_off_label: word,
      daily: word,
      weekly: word,
    })
    .nullish()
    .transform((value) => value ?? null)
    .catch(null),
})

const rowFields = z.object({
  expected_minutes: num,
  worked_minutes: num,
  regular_minutes: num,
  paid_leave_minutes: num,
  hourly_rate: maybeNum,
  period_salary: maybeNum,
  day_rate: maybeNum,
  working_days: num,
  present_days: num,
  absent_days: num,
  late_days: num,
  incomplete_days: num,
  holiday_days: num,
  paid_leave_days: num,
  unpaid_leave_days: num,
  not_employed_days: num,
  worked: word,
  expected: word,
  overtime: word,
  overtime_minutes: num,
  employee: employeeSchema,
  is_active: z
    .boolean()
    .nullish()
    .transform((value) => value ?? true)
    .catch(true),
  salary_type: maybeWord,
  salary_text: maybeWord,
  // Whether the month is paid. The list's field names are not documented, so the likely ones are read.
  payment_status: word,
  payment_status_label: word,
  payslip_status: word,
  pay: paySchema
    .nullish()
    .transform((value) => value ?? null)
    .catch(null),
  note: maybeWord,
  // Pay confirmation. Only `can_confirm` / `can_undo` are named by the API guide; the other names
  // are likely ones, read as they come (see `utils/confirmation.ts`) so none can fail the list.
  confirmation: z.unknown().optional(),
  confirmation_status: z.unknown().optional(),
  confirmation_label: z.unknown().optional(),
  can_confirm: z.unknown().optional(),
  can_undo: z.unknown().optional(),
  confirmed_by: z.unknown().optional(),
  confirmed_by_name: z.unknown().optional(),
  confirmed_at: z.unknown().optional(),
  changed_since_confirmation: z.unknown().optional(),
  needs_reconfirm: z.unknown().optional(),
  net_pay: z.unknown().optional(),
  net_pay_text: z.unknown().optional(),
  downloaded: z.unknown().optional(),
  downloaded_at: z.unknown().optional(),
  payment: z.unknown().optional(),
})

/** The list nests these in `confirmation` and `payment`; the screens read them off the row. */
const rowSchema = rowFields.transform((row) => {
  const confirmation = record(row.confirmation)
  const payment = record(row.payment)
  return {
    ...row,
    can_confirm: row.can_confirm ?? confirmation.can_confirm,
    can_undo: row.can_undo ?? confirmation.can_undo,
    downloaded_at:
      row.downloaded_at !== undefined ? row.downloaded_at : confirmation.exported_at,
    payment_status: row.payment_status || text(payment.status),
    payment_status_label: row.payment_status_label || text(payment.label),
    net_pay: row.net_pay ?? payment.net_pay,
    net_pay_text: row.net_pay_text ?? payment.net_pay_text,
  }
})

const totalsSchema = z.object({
  employees: num,
  missing_salary: num,
  worked: word,
  overtime: word,
  total_pay_text: word,
  confirmed: z.unknown().optional(),
  not_confirmed: z.unknown().optional(),
})

export const payrollResponseSchema = z.object({
  message: word,
  period: orEmpty(periodSchema),
  settings: orEmpty(settingsSchema),
  items: z
    .array(rowSchema)
    .nullish()
    .transform((value) => value ?? []),
  totals: orEmpty(totalsSchema),
  page: num,
  page_size: num,
  total: num,
  total_pages: num,
})

export const payrollSettingsResponseSchema = z.object({
  message: word,
  settings: orEmpty(settingsSchema),
})

export type PayrollPeriod = z.infer<typeof periodSchema>
export type PayrollSettings = z.infer<typeof settingsSchema>
export type PayrollRow = z.infer<typeof rowSchema>
export type PayrollPayLine = z.infer<typeof payLineSchema>
export type PayrollTotals = z.infer<typeof totalsSchema>
export type Payroll = z.infer<typeof payrollResponseSchema>
export type PayrollSettingsAnswer = z.infer<typeof payrollSettingsResponseSchema>

export const PAYROLL_PERIODS = ['month', 'week'] as const
export type PayrollPeriodKind = (typeof PAYROLL_PERIODS)[number]
export const PAYROLL_SORTS = ['name', 'employee_code', 'total_pay', 'worked'] as const
export type PayrollSort = (typeof PAYROLL_SORTS)[number]
export const PAYROLL_SALARY_TYPES = ['annual', 'monthly', 'hourly', 'none'] as const
export const PAYROLL_PAYMENTS = ['paid', 'pending'] as const
export const PAYROLL_ROLES = ['driver', 'warehouse', 'office', 'hr', 'admin'] as const
export const PAYROLL_CONFIRMATIONS = ['confirmed', 'not_confirmed'] as const
export type PayrollConfirmationStatus = (typeof PAYROLL_CONFIRMATIONS)[number]

/** `PUT /hr/payroll/settings`: only the parts that changed. */
export interface PayrollSettingsBody {
  overtime_rate?: number
  company?: Record<string, unknown>
  pension?: Record<string, unknown>
}

/** `POST /hr/payroll/confirm`: one or many employees for one month (weeks are not confirmed). */
export interface PayrollConfirmBody {
  month: string
  employees: string[]
  status: PayrollConfirmationStatus
  /** Confirm although the backend warned about something (a missing check-out…). */
  accept_warnings?: boolean
  reason?: string
}

export interface PayrollConfirmAnswer {
  message: string
  warnings: string[]
  /** The backend says nothing was changed and waits for the warnings to be accepted. */
  blocked: boolean
  /** Employees the backend left unchanged, and why; each reason is also in `warnings`. */
  skipped: { code: string; canAccept: boolean }[]
}

/** The answer's shape is not documented, so it is read leniently: it can never fail a saved change. */
export function readPayrollConfirm(data: unknown): PayrollConfirmAnswer {
  const top = record(data)
  const source = { ...top, ...record(top.result) }
  const list = Array.isArray(source.warnings) ? source.warnings : []
  const warnings = list.flatMap((item): string[] => {
    if (typeof item === 'string') return [item]
    const entry = record(item)
    const message = text(entry.message) || text(entry.warning) || text(entry.label)
    const who = text(entry.full_name) || text(entry.employee_code) || text(entry.employee)
    return message ? [who ? `${who}: ${message}` : message] : []
  })
  // A 200 can still change nobody: `changed: []` with each employee in `skipped`.
  const skipped = (Array.isArray(source.skipped) ? source.skipped : []).map((item) => {
    const entry = record(item)
    const reason = text(entry.reason) || text(entry.message) || 'Skipped.'
    const who = text(entry.full_name) || text(entry.employee_code)
    warnings.push(who ? `${who}: ${reason}` : reason)
    return { code: text(entry.employee_code), canAccept: entry.can_accept === true }
  })
  const nobody = Array.isArray(source.changed) && source.changed.length === 0
  return {
    message: text(source.message),
    warnings,
    skipped,
    blocked:
      source.needs_confirmation === true ||
      source.requires_accept_warnings === true ||
      source.applied === false ||
      (nobody && skipped.length > 0),
  }
}

/** The query of `GET /hr/payroll` and `GET /hr/payroll/export` (the export has no paging). */
export interface PayrollParams {
  period?: PayrollPeriodKind
  /** `YYYY-MM`, for `period=month`. */
  month?: string
  /** Any date of the week (`YYYY-MM-DD`), for `period=week`. */
  week?: string
  search?: string
  role?: string
  salary_type?: string
  /** `paid` or `pending`: only the employees whose month is in that state. */
  payment?: string
  /** `confirmed` or `not_confirmed`. */
  confirmation?: string
  /** For the export only: the ticked employee IDs, with commas. */
  employees?: string
  sort?: PayrollSort
  order?: 'asc' | 'desc'
  page?: number
  page_size?: number
}

/** The largest page the API allows. */
export const PAYROLL_MAX_PAGE_SIZE = 200

const daySchema = z.object({
  date: word,
  weekday: word,
  day_type: word,
  status: maybeWord,
  label: maybeWord,
  note: maybeWord,
  check_in_time: maybeWord,
  check_out_time: maybeWord,
  worked_minutes: num,
  expected_minutes: num,
  overtime_minutes: num,
  // Not documented beyond "leave", "what the day earned" and "what it had deducted": read as
  // they come (a number, text or a small object) and shown by the page.
  leave: z.unknown().optional(),
  day_pay: z.unknown().optional(),
  deduction: z.unknown().optional(),
})

export const employeePayrollResponseSchema = z.object({
  message: word,
  period: orEmpty(periodSchema),
  settings: orEmpty(settingsSchema),
  row: rowSchema,
  days: list(daySchema),
  /** When this employee's record was last changed (UTC); null until somebody edits it. */
  updated_at: z
    .string()
    .nullish()
    .catch(null)
    .transform((value) => value || null),
  /** Who changed it last (a name, or a user object read for its name); '' when nobody has. */
  updated_by: z
    .unknown()
    .optional()
    .transform((value) => personName(value)),
})

export type PayrollDay = z.infer<typeof daySchema>
export type EmployeePayroll = z.infer<typeof employeePayrollResponseSchema>

/** The query of `GET /hr/payroll/employees/{ref}` (the same period words as the list). */
export type EmployeePayrollParams = Pick<PayrollParams, 'period' | 'month' | 'week'>
