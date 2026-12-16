import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type {
  LeaveApplyBody,
  LeaveItem,
  LeaveList,
  LeaveUpdateBody,
  MyLeave,
} from '../../../lib/api/leave.ts'

/** The new copy of a request over the old one; what the answer leaves out keeps its old value. */
function merge(old: LeaveItem, next: LeaveItem): LeaveItem {
  return {
    ...old,
    ...next,
    employeeName: next.employeeName || old.employeeName,
    employeeCode: next.employeeCode || old.employeeCode,
    leaveName: next.leaveName || old.leaveName,
    color: next.color || old.color,
  }
}

/**
 * Apply for leave (`POST /hr/leave`). Never retried (a repeat could apply twice). When it works the
 * leave queries are read again, so the balance cards and the list show what the backend now says.
 */
export function useApplyLeave() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (body: LeaveApplyBody) => api.hr.applyLeave(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['leave'] }),
  })
  return {
    apply: mutation.mutateAsync,
    isApplying: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}

/**
 * One request with its timeline (`GET /hr/leave/{id}`), asked for only when its details window is
 * open. The row already on screen is shown meanwhile; a failure only adds a quiet note.
 */
export function useLeaveDetail(id: string) {
  const query = useQuery({
    queryKey: ['leave', 'detail', id],
    queryFn: () => api.hr.leaveDetail(id),
    retry: false,
    staleTime: 30_000,
  })
  return {
    detail: query.data ?? null,
    isPending: query.isPending,
    error: query.isError ? toUserMessage(query.error) : null,
  }
}

/**
 * Corrects a request (`PUT /hr/leave/{id}`, a `change_reason` is required). Never retried. The row is
 * replaced by the leave in the answer in every cached list, then every leave query is read again
 * (balances, counts and the timeline).
 */
export function useUpdateLeave() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (request: { id: string; body: LeaveUpdateBody }) =>
      api.hr.updateLeave(request.id, request.body),
    onSuccess: (answer) => {
      const leave = answer.leave
      if (leave) {
        queryClient.setQueriesData<LeaveList>({ queryKey: ['leave', 'list'] }, (old) =>
          old
            ? {
                ...old,
                items: old.items.map((item) =>
                  item.id === leave.id ? merge(item, leave) : item,
                ),
              }
            : old,
        )
        queryClient.setQueriesData<MyLeave>({ queryKey: ['leave', 'me'] }, (old) =>
          old
            ? {
                ...old,
                items: old.items.map((item) =>
                  item.id === leave.id ? merge(item, leave) : item,
                ),
              }
            : old,
        )
      }
      return queryClient.invalidateQueries({ queryKey: ['leave'] })
    },
  })
  return {
    save: mutation.mutateAsync,
    isSaving: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}

export type LeaveAction = 'approve' | 'reject' | 'cancel'

/**
 * Approve, reject or cancel one request (`POST /hr/leave/{id}/<action>`, an optional note). Never
 * retried. The moment the backend answers, that row is replaced by the leave in the answer in every
 * cached list (so it changes with no loader), then the lists are read again so the tab counts and
 * balances are right.
 */
export function useLeaveAction() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (request: { id: string; action: LeaveAction; note?: string }) =>
      api.hr.leaveAction(request.id, request.action, request.note),
    onSuccess: (answer) => {
      const leave = answer.leave
      if (leave) {
        queryClient.setQueriesData<LeaveList>({ queryKey: ['leave', 'list'] }, (old) =>
          old
            ? {
                ...old,
                items: old.items.map((item) =>
                  item.id === leave.id ? merge(item, leave) : item,
                ),
              }
            : old,
        )
        queryClient.setQueriesData<MyLeave>({ queryKey: ['leave', 'me'] }, (old) =>
          old
            ? {
                ...old,
                items: old.items.map((item) =>
                  item.id === leave.id ? merge(item, leave) : item,
                ),
              }
            : old,
        )
      }
      return queryClient.invalidateQueries({ queryKey: ['leave'] })
    },
  })
  return {
    run: mutation.mutateAsync,
    isRunning: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}

/**
 * "3 days · 17 left" under the apply form, before Submit (`POST /hr/leave/preview`). It changes
 * nothing, so it is a query; it is asked once the dates are there and a refusal (no working days,
 * more than the balance…) is the backend's own message.
 */
export function useLeavePreview(body: LeaveApplyBody | null) {
  const query = useQuery({
    queryKey: ['leave-preview', body],
    queryFn: () => api.hr.previewLeave(body as LeaveApplyBody),
    enabled: body !== null,
    retry: false,
    staleTime: 0,
  })
  return {
    preview: body ? (query.data ?? null) : null,
    isChecking: body !== null && query.isFetching,
    error: body && query.isError ? toUserMessage(query.error) : null,
  }
}
