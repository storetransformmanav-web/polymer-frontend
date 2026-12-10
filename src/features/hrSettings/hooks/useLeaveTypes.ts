import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { LeaveTypeBody } from '../../../lib/api/leave.ts'

const KEY = ['hr-settings', 'leave-types']

/** The leave types and allowances (`GET /hr/leave/me`), asked when the Settings page opens. */
export function useLeaveTypes() {
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => api.hr.leaveTypes(),
    staleTime: 30_000,
  })
  return {
    types: query.data ?? [],
    isPending: query.isPending,
    error: query.isError ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}

/**
 * Adds a leave type (`POST /hr/settings/leave-types`). Never retried. When it works the list is read
 * again, and the leave screens' type lists (balances, apply form, filters) are marked stale.
 */
export function useAddLeaveType() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: LeaveTypeBody) => api.hr.addLeaveType(body),
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: KEY })
      void client.invalidateQueries({ queryKey: ['leave'] })
    },
  })
}
