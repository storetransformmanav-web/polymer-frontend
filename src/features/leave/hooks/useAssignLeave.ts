import { useQuery } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'

/** One person HR can assign leave to: the name to show and the `employee` reference to send. */
export interface LeaveEmployee {
  /** The employee code ("PBP-1001"), else the CRM user id — what `employee` takes. */
  ref: string
  name: string
  code: string
}

/**
 * The people leave can be assigned to (`GET /users?status=active&page_size=100`, name and staff
 * number). Asked for only while the Assign leave window is open (`enabled`); the backend decides
 * whom HR may see.
 */
export function useLeaveEmployees(enabled: boolean) {
  const query = useQuery({
    queryKey: ['leave', 'employee-options'],
    queryFn: () => api.users.list({ page_size: 100, status: 'active' }),
    enabled,
    staleTime: 60_000,
  })
  const employees: LeaveEmployee[] = (query.data?.items ?? []).map((user) => {
    const code = (user.employee_code ?? user.employee?.employee_code ?? '').trim()
    return { ref: code || user.id, name: user.full_name || user.email, code }
  })
  return {
    employees,
    isLoading: enabled && query.isPending,
    error: query.isError ? toUserMessage(query.error) : null,
  }
}

/**
 * One employee's balances, recent requests and leave types (`GET /hr/leave/employees/{ref}`), shown
 * beside the Assign leave form. Asked for once an employee is chosen.
 */
export function useEmployeeLeave(ref: string) {
  const query = useQuery({
    queryKey: ['leave', 'employee', ref],
    queryFn: () => api.hr.employeeLeave(ref),
    enabled: ref !== '',
    staleTime: 30_000,
  })
  return {
    data: ref ? (query.data ?? null) : null,
    isLoading: ref !== '' && query.isPending,
    error: ref && query.isError ? toUserMessage(query.error) : null,
  }
}
