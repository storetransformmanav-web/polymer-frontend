import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { EmployeePayrollParams } from '../../../lib/api/payroll.ts'

/**
 * One employee's payroll (`GET /hr/payroll/employees/{ref}`): the row and every day of the period.
 * Cached per employee and period; the previous period stays on screen while the next loads.
 */
export function useEmployeePayroll(ref: string, params: EmployeePayrollParams) {
  const query = useQuery({
    queryKey: ['payroll', 'employee', ref, params],
    queryFn: () => api.hr.employeePayroll(ref, params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    enabled: ref !== '',
  })
  return {
    data: query.data ?? null,
    isPending: query.isPending,
    isFetching: query.isFetching,
    isShowingPrevious: query.isPlaceholderData,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    /** A re-read failed while the earlier answer is still on screen. */
    refreshError: query.isError && query.data ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}
