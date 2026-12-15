import { z } from 'zod'

/**
 * HRMS → Payroll: `GET /hr/payroll`, `GET /hr/payroll/export`, `GET` and `PUT /hr/payroll/settings`.
 *
 * The backend works out every figure (hours, days, pay and its working); nothing is calculated in
 * the app. Every answer is read leniently — a missing number is 0, a missing word is empty — so one
 * differently spelt field can never blank the page. Administrators only: anyone else gets a 403,
 * which the page shows as the backend's own message.
 */

const num = z
  .number()
  .nullish()
  .transform((value) => value ?? 0)
const word = z
  .string()
  .nullish()
  .transform((value) => value ?? '')
const maybeWord = z
  .string()
  .nullish()
  .transform((value) => value || null)
const flag = z
  .boolean()
  .nullish()
  .transform((value) => value ?? false)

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
    .transform((value) => value ?? true),
  salaries_ready: z
    .boolean()
    .nullish()
    .transform((value) => value ?? true),
  overtime_rate: num,
  overtime_rate_text: word,
  currency: word,
  rules: z
    .array(z.string())
    .nullish()
    .transform((value) => value ?? []),
  updated_at: maybeWord,
  updated_by: maybeWord,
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
  lines: z
    .array(payLineSchema)
    .nullish()
    .transform((value) => value ?? []),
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
    .transform((value) => value ?? null),
})

const maybeNum = z
  .number()
  .nullish()
  .transform((value) => value ?? null)

const rowSchema = z.object({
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
    .transform((value) => value ?? true),
  salary_type: maybeWord,
  salary_text: maybeWord,
  // Whether the month is paid. The list's field names are not documented, so the likely ones are read.
  payment_status: word,
  payment_status_label: word,
  payslip_status: word,
  pay: paySchema.nullish().transform((value) => value ?? null),
  note: maybeWord,
})

const totalsSchema = z.object({
  employees: num,
  missing_salary: num,
  worked: word,
  overtime: word,
  total_pay_text: word,
})

export const payrollResponseSchema = z.object({
  message: word,
  period: periodSchema,
  settings: settingsSchema,
  items: z
    .array(rowSchema)
    .nullish()
    .transform((value) => value ?? []),
  totals: totalsSchema,
  page: num,
  page_size: num,
  total: num,
  total_pages: num,
})

export const payrollSettingsResponseSchema = z.object({
  message: word,
  settings: settingsSchema,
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
  period: periodSchema,
  settings: settingsSchema,
  row: rowSchema,
  days: z
    .array(daySchema)
    .nullish()
    .transform((value) => value ?? []),
})

export type PayrollDay = z.infer<typeof daySchema>
export type EmployeePayroll = z.infer<typeof employeePayrollResponseSchema>

/** The query of `GET /hr/payroll/employees/{ref}` (the same period words as the list). */
export type EmployeePayrollParams = Pick<PayrollParams, 'period' | 'month' | 'week'>
