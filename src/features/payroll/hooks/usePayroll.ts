import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type {
  PayrollParams,
  PayrollPeriodKind,
  PayrollSort,
} from '../../../lib/api/payroll.ts'

export interface PayrollFilters {
  period: PayrollPeriodKind
  /** The month (`YYYY-MM`) or a day of the week the arrows moved to; '' = the current one. */
  anchor: string
  search: string
  role: string
  salaryType: string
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
  sort: 'name',
  order: 'asc',
  page: 1,
  pageSize: 50,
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
    filters.sort !== DEFAULT_PAYROLL_FILTERS.sort ||
    filters.order !== DEFAULT_PAYROLL_FILTERS.order
  )
}

/**
 * The payroll (`GET /hr/payroll`, administrators): every figure, filter, sort and page is the
 * server's. Each distinct query is cached and the previous rows stay on screen while the next
 * one loads; a refusal (403) is shown as the backend's own message.
 */
export function usePayroll() {
  const [filters, setFilters] = useState(DEFAULT_PAYROLL_FILTERS)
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
    hasFilters: hasActivePayrollFilters(filters),
    /** Anything other than a page change sends the list back to page 1. */
    change: (changes: Partial<PayrollFilters>) =>
      setFilters((current) => ({
        ...current,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      })),
    /** Back to this month with no search, filter or sort; only the page size is kept. */
    reset: () =>
      setFilters((current) => ({
        ...DEFAULT_PAYROLL_FILTERS,
        pageSize: current.pageSize,
      })),
    retry: () => void query.refetch(),
  }
}

/** Saves the overtime rate (`PUT /hr/payroll/settings`); never retried. The payroll is re-read after. */
export function useSavePayrollSettings() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (overtimeRate: number) => api.hr.savePayrollSettings(overtimeRate),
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
