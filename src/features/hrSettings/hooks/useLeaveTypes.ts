import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type {
  LeaveTypeBody,
  LeaveTypeSetting,
  LeaveTypeUpdateBody,
} from '../../../lib/api/leave.ts'

// Not under ['hr-settings']: the settings saves patch every query under that key as a settings object.
const KEY = ['hr-leave-types']

/**
 * The leave types and allowances. They come with the settings page's own call (`GET /hr/settings`,
 * its `leave_types`), so nothing extra is asked. Only when that answer has no `leave_types` at all
 * (an older backend) are they read from `GET /hr/leave/me`.
 */
export function useLeaveTypes(fromSettings: LeaveTypeSetting[] | undefined) {
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => api.hr.leaveTypes(),
    staleTime: 30_000,
    enabled: fromSettings === undefined,
  })
  if (fromSettings !== undefined) {
    return { types: fromSettings, isPending: false, error: null, retry: () => undefined }
  }
  return {
    types: query.data ?? [],
    isPending: query.isPending,
    error: query.isError ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}

/** Re-reads the settings page (its `leave_types`) and the leave screens after a leave type changes. */
function refreshLeaveTypes(client: ReturnType<typeof useQueryClient>) {
  void client.invalidateQueries({ queryKey: KEY })
  void client.invalidateQueries({ queryKey: ['hr-settings'] })
  void client.invalidateQueries({ queryKey: ['leave'] })
}

/** Edits a leave type (`PUT /hr/settings/leave-types/{code}`). Never retried; refreshes the lists after. */
export function useUpdateLeaveType() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body: LeaveTypeUpdateBody }) =>
      api.hr.updateLeaveType(code, body),
    retry: false,
    onSuccess: () => refreshLeaveTypes(client),
  })
}

/** Deletes a never-used leave type (`DELETE /hr/settings/leave-types/{code}`). Never retried. */
export function useDeleteLeaveType() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (code: string) => api.hr.deleteLeaveType(code),
    retry: false,
    onSuccess: () => refreshLeaveTypes(client),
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
    onSuccess: () => refreshLeaveTypes(client),
  })
}
