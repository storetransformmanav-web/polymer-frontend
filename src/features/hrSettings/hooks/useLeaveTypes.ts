import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { LeaveTypeBody, LeaveTypeUpdateBody } from '../../../lib/api/leave.ts'

// Not under ['hr-settings']: the settings saves patch every query under that key as a settings object.
const KEY = ['hr-leave-types']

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

/** Edits a leave type (`PUT /hr/settings/leave-types/{code}`). Never retried; refreshes the lists after. */
export function useUpdateLeaveType() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body: LeaveTypeUpdateBody }) =>
      api.hr.updateLeaveType(code, body),
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: KEY })
      void client.invalidateQueries({ queryKey: ['leave'] })
    },
  })
}

/** Deletes a never-used leave type (`DELETE /hr/settings/leave-types/{code}`). Never retried. */
export function useDeleteLeaveType() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (code: string) => api.hr.deleteLeaveType(code),
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: KEY })
      void client.invalidateQueries({ queryKey: ['leave'] })
    },
  })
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
