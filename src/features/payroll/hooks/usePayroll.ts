import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useAppSelector } from '../../../app/store/hooks.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type {
  EmployeeSalaryBody,
  PayslipPayBody,
  PayslipReopenBody,
  PayslipSaveBody,
} from '../../../lib/api/payslips.ts'
import type {
  PayrollConfirmationStatus,
  PayrollConfirmBody,
  PayrollParams,
  PayrollPeriodKind,
  PayrollSettingsBody,
  PayrollSort,
} from '../../../lib/api/payroll.ts'
import { readSavedFilters, saveFilters } from '../utils/savedFilters.ts'

export interface PayrollFilters {
  period: PayrollPeriodKind
  /**
   * The month (`YYYY-MM`) or a day of the week the arrows moved to; '' = the current one. The page
   * opens on last month (`defaultPayrollFilters`).
   */
  anchor: string
  search: string
  role: string
  salaryType: string
  /** `paid` or `pending`; '' = every employee. */
  payment: string
  /** `confirmed` or `not_confirmed`; '' = every employee. */
  confirmation: string
  sort: PayrollSort
  order: 'asc' | 'desc'
  page: number
  pageSize: number
}

export const DEFAULT_PAYROLL_FILTERS: PayrollFilters = {
  period: 'month',
  anchor: '',
  search: '',
  role: '',
  salaryType: '',
  payment: '',
  confirmation: '',
  sort: 'name',
  order: 'asc',
  page: 1,
  pageSize: 50,
}

/** A UK calendar month (`YYYY-MM`), `offset` months from the one we are in. */
export function ukMonth(offset = 0, now = new Date()): string {
  const [year, month] = now
    .toLocaleDateString('en-CA', { timeZone: 'Europe/London' })
    .split('-')
    .map(Number)
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7)
}

/**
 * Where Payroll opens, and where Clear All returns: last month — the month that is over and
 * waiting to be confirmed and paid.
 */
export function defaultPayrollFilters(now = new Date()): PayrollFilters {
  return { ...DEFAULT_PAYROLL_FILTERS, anchor: ukMonth(-1, now) }
}

/** Whether the period on screen is the one Payroll opens on (last month). */
export function isDefaultPayrollPeriod(
  filters: PayrollFilters,
  now = new Date(),
): boolean {
  return filters.period === 'month' && filters.anchor === ukMonth(-1, now)
}

/** The query without paging — what the export sends as well. */
export function toPayrollFilterParams(filters: PayrollFilters): PayrollParams {
  const params: PayrollParams = {
    period: filters.period,
    sort: filters.sort,
    order: filters.order,
  }
  if (filters.anchor) {
    if (filters.period === 'month') params.month = filters.anchor
    else params.week = filters.anchor
  }
  const search = filters.search.trim()
  if (search) params.search = search
  if (filters.role) params.role = filters.role
  if (filters.salaryType) params.salary_type = filters.salaryType
  if (filters.payment) params.payment = filters.payment
  if (filters.confirmation) params.confirmation = filters.confirmation
  return params
}

export function toPayrollParams(filters: PayrollFilters): PayrollParams {
  return {
    ...toPayrollFilterParams(filters),
    page: filters.page,
    page_size: filters.pageSize,
  }
}

export function hasActivePayrollFilters(filters: PayrollFilters): boolean {
  return (
    filters.search.trim() !== '' ||
    filters.role !== '' ||
    filters.salaryType !== '' ||
    filters.payment !== '' ||
    filters.confirmation !== '' ||
    filters.sort !== DEFAULT_PAYROLL_FILTERS.sort ||
    filters.order !== DEFAULT_PAYROLL_FILTERS.order
  )
}

/**
 * What a view-only user (Finance) is shown: for the running month everyone, since nothing can be
 * confirmed before it ends; otherwise only confirmed pay that is still to be paid.
 */
export function viewOnlyFilters(
  filters: PayrollFilters,
  now = new Date(),
): PayrollFilters {
  const thisMonth = ukMonth(0, now)
  const running =
    filters.period === 'month' &&
    (!filters.anchor || filters.anchor.slice(0, 7) === thisMonth)
  return running
    ? { ...filters, confirmation: '', payment: '' }
    : { ...filters, confirmation: 'confirmed', payment: 'pending' }
}

/**
 * The payroll (`GET /hr/payroll`, administrators): every figure, filter, sort and page is the
 * server's. Each distinct query is cached and the previous rows stay on screen while the next
 * one loads; a refusal (403) is shown as the backend's own message.
 */
export function usePayroll(viewOnly = false) {
  const user = useAppSelector((state) => String(state.auth.session?.user.id ?? ''))
  const [chosen, setFilters] = useState((): PayrollFilters => {
    const saved = readSavedFilters(user)
    if (!saved) return defaultPayrollFilters()
    // Saved before Payroll opened on last month: no month then meant "the one we are in", which
    // nobody chose.
    return saved.period === 'month' && !saved.anchor
      ? { ...saved, anchor: ukMonth(-1) }
      : saved
  })
  useEffect(() => saveFilters(user, chosen), [user, chosen])
  const filters = viewOnly ? viewOnlyFilters(chosen) : chosen
  const params = toPayrollParams(filters)

  const query = useQuery({
    queryKey: ['payroll', 'list', params],
    queryFn: () => api.hr.payroll(params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })

  return {
    filters,
    params,
    data: query.data ?? null,
    isPending: query.isPending,
    isFetching: query.isFetching,
    isShowingPrevious: query.isPlaceholderData,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    /** A re-read failed while the earlier answer is still on screen. */
    refreshError: query.isError && query.data ? toUserMessage(query.error) : null,
    hasFilters: hasActivePayrollFilters(chosen),
    /** Anything other than a page change sends the list back to page 1. */
    change: (changes: Partial<PayrollFilters>) =>
      setFilters((current) => ({
        ...current,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      })),
    /** Back to last month with no search, filter or sort; only the page size is kept. */
    reset: () =>
      setFilters((current) => ({
        ...defaultPayrollFilters(),
        pageSize: current.pageSize,
      })),
    retry: () => void query.refetch(),
  }
}

/** Saves the payroll settings (`PUT /hr/payroll/settings`); never retried. The payroll is re-read after. */
export function useSavePayrollSettings() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (body: PayrollSettingsBody) => api.hr.savePayrollSettings(body),
    retry: false,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['payroll'] }),
  })
  return {
    save: mutation.mutateAsync,
    isSaving: mutation.isPending,
    error: mutation.isError ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}

/**
 * One employee's payslip for a month (`GET /hr/payroll/payslips/{ref}`), asked for only when
 * `enabled`. Another month's payslip is never shown in its place while it loads: its buttons
 * (Mark as paid, Edit, Reopen, PDF) act on the month asked for.
 */
export function usePayslip(ref: string, month: string, enabled = true) {
  const on = enabled && ref !== '' && /^\d{4}-\d{2}$/.test(month)
  const query = useQuery({
    queryKey: ['payroll', 'payslip', ref, month],
    queryFn: () => api.hr.payslip(ref, month),
    enabled: on,
    staleTime: 30_000,
  })
  return {
    payslip: query.data?.payslip ?? null,
    message: query.data?.message ?? '',
    isPending: on && query.isPending,
    isFetching: query.isFetching,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    /** The last read failed although an older copy is still shown (null otherwise). */
    refreshError: query.isError && query.data ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}

/** One employee's months for a year (`GET /hr/payroll/employees/{ref}/payslips`). */
export function usePayslipYear(ref: string, year: number, enabled = true) {
  const query = useQuery({
    queryKey: ['payroll', 'payslip-year', ref, year],
    queryFn: () => api.hr.employeePayslips(ref, year),
    enabled: enabled && ref !== '',
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  })
  return {
    items: query.data?.items ?? [],
    isPending: query.isPending,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}

/** Runs a payroll write (never retried) and re-reads everything under `['payroll']` after it. */
function usePayrollWrite<Input, Answer extends { message: string }>(
  write: (input: Input) => Promise<Answer>,
) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: write,
    retry: false,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['payroll'] }),
  })
  return {
    save: mutation.mutateAsync,
    isSaving: mutation.isPending,
    error: mutation.isError ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}

/** Saves one employee's payslip amounts (`PUT /hr/payroll/payslips/{ref}`). */
export function useSavePayslip() {
  return usePayrollWrite((input: { ref: string; month: string; body: PayslipSaveBody }) =>
    api.hr.savePayslip(input.ref, input.month, input.body),
  )
}

/** Marks a month as paid for one or many employees (`POST …/payslips/pay`). */
export function usePayPayslips() {
  return usePayrollWrite((body: PayslipPayBody) => api.hr.payPayslips(body))
}

/** Sets one or many employees to Confirmed or Not confirmed (`POST /hr/payroll/confirm`). */
export function useConfirmPayroll() {
  return usePayrollWrite((body: PayrollConfirmBody) => api.hr.confirmPayroll(body))
}

/** Reopens a paid month (`POST …/payslips/reopen`). */
export function useReopenPayslip() {
  return usePayrollWrite((body: PayslipReopenBody) => api.hr.reopenPayslip(body))
}

/** Saves the salary and pay type (`PUT /hr/employees/{ref}`). */
export function useSaveEmployeeSalary() {
  return usePayrollWrite((input: { ref: string; body: EmployeeSalaryBody }) =>
    api.hr.saveEmployeeSalary(input.ref, input.body),
  )
}

/** One employee's salary record, for those who manage payroll. */
export function useSalaryRecord(ref: string, enabled: boolean) {
  const query = useQuery({
    queryKey: ['payroll', 'salary', ref],
    queryFn: () => api.hr.salaryRecord(ref),
    enabled: enabled && ref !== '',
    staleTime: 30_000,
  })
  return {
    record: query.data ?? null,
    /** The first read is still on its way. */
    loading: query.isLoading,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}

/** Removes a planned salary change (`DELETE …/salary-changes/{starts_on}`). */
export function useDeleteSalaryChange() {
  return usePayrollWrite((input: { ref: string; startsOn: string }) =>
    api.hr.deleteSalaryChange(input.ref, input.startsOn),
  )
}

/** A confirmation switched on the list: being saved, or accepted by the backend. */
export interface SentConfirmation {
  status: PayrollConfirmationStatus
  saving: boolean
}

const SENT_KEY = ['payroll-confirmations']

/** Where a sent confirmation is kept: by the period's kind and first day, and the employee. */
export const sentConfirmationKey = (kind: string, dateFrom: string, code: string) =>
  `${kind}|${dateFrom}|${code}`
const NOTHING_SENT: Record<string, SentConfirmation> = {}

/**
 * What the list has sent to `POST /hr/payroll/confirm`, by period and employee, so a switch stays
 * where it was put while the rows don't carry a status. Kept until the session ends (the query
 * cache is cleared then); never stored.
 */
export function useSentConfirmations() {
  const queryClient = useQueryClient()
  const { data } = useQuery({
    queryKey: SENT_KEY,
    queryFn: () => NOTHING_SENT,
    initialData: NOTHING_SENT,
    enabled: false,
    gcTime: Infinity,
  })
  return {
    sent: data,
    /** `null` forgets the keys (the backend did not save them). */
    remember: (keys: string[], value: SentConfirmation | null) =>
      queryClient.setQueryData<Record<string, SentConfirmation>>(
        SENT_KEY,
        (current = NOTHING_SENT) => {
          const next = { ...current }
          for (const key of keys) {
            if (value) next[key] = value
            else delete next[key]
          }
          return next
        },
      ),
  }
}

const PAID_KEY = ['payroll-paid']
const NOTHING_PAID: Record<string, true> = {}

/** Where a month marked as paid from this screen is kept: by month (`YYYY-MM`) and employee. */
export const paidMarkKey = (month: string, code: string) => `${month}|${code}`

/**
 * The months this session marked as paid (`POST …/payslips/pay`), by employee, so Mark as paid
 * is not offered again while the rows don't say they are paid. A row that states its own payment
 * status always wins; a reopen forgets the mark. Kept until the session ends; never stored.
 */
export function usePaidMarks() {
  const queryClient = useQueryClient()
  const { data } = useQuery({
    queryKey: PAID_KEY,
    queryFn: () => NOTHING_PAID,
    initialData: NOTHING_PAID,
    enabled: false,
    gcTime: Infinity,
  })
  return {
    isMarked: (month: string, code: string) => data[paidMarkKey(month, code)] === true,
    /** `false` forgets them (the month was reopened). */
    remember: (keys: string[], paid: boolean) =>
      queryClient.setQueryData<Record<string, true>>(
        PAID_KEY,
        (current = NOTHING_PAID) => {
          const next = { ...current }
          for (const key of keys) {
            if (paid) next[key] = true
            else delete next[key]
          }
          return next
        },
      ),
  }
}
