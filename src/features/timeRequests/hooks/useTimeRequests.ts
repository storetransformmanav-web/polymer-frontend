import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useIsAdmin } from '../../../hooks/useAccess.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type {
  AttendanceRequestBody,
  AttendanceRequestList,
  AttendanceRequestListParams,
} from '../../../lib/api/attendanceRequests.ts'
import { api, type AttendancePunchBody } from '../../../lib/api/endpoints.ts'

export type RequestStatusTab = 'all' | 'pending' | 'approved' | 'rejected' | 'cancelled'

export interface TimeRequestFilters {
  search: string
  status: RequestStatusTab
  page: number
  pageSize: number
}

export const DEFAULT_TIME_REQUEST_FILTERS: TimeRequestFilters = {
  search: '',
  status: 'all',
  page: 1,
  pageSize: 20,
}

function toParams(filters: TimeRequestFilters): AttendanceRequestListParams {
  const params: AttendanceRequestListParams = {
    page: filters.page,
    page_size: filters.pageSize,
  }
  const search = filters.search.trim()
  if (search) params.search = search
  if (filters.status !== 'all') params.status = filters.status
  return params
}

/**
 * A list of manual-hours requests with filters and paging: `mine` is the signed-in person's own
 * (`GET /hr/attendance/requests/me`), `all` is everyone's (`GET /hr/attendance/requests`, HR and
 * administrators). Each distinct query is cached and the previous rows stay while the next loads.
 * `enabled` is false for a list nobody is looking at, so nothing is asked.
 */
export function useTimeRequestList(mode: 'mine' | 'all', enabled: boolean) {
  const [filters, setFilters] = useState(DEFAULT_TIME_REQUEST_FILTERS)
  const params = toParams(filters)
  const query = useQuery({
    queryKey: ['time-requests', mode, params],
    queryFn: () =>
      mode === 'mine'
        ? api.hr.myAttendanceRequests(params)
        : api.hr.attendanceRequestList(params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    enabled,
  })
  return {
    filters,
    data: query.data ?? null,
    items: query.data?.items ?? [],
    isPending: query.isPending,
    isFetching: query.isFetching,
    isShowingPrevious: query.isPlaceholderData,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    hasFilters: filters.search.trim() !== '' || filters.status !== 'all',
    /** Anything other than an explicit page change sends the list back to page 1. */
    setFilters: (changes: Partial<TimeRequestFilters>) =>
      setFilters((current) => ({
        ...current,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      })),
    resetFilters: () =>
      setFilters((current) => ({
        ...DEFAULT_TIME_REQUEST_FILTERS,
        pageSize: current.pageSize,
      })),
    retry: () => void query.refetch(),
  }
}

/**
 * "8h 30m" under the form while it is typed (`POST /hr/attendance/requests/preview`): asked once the
 * day and both times are in, a little after the last keystroke, and never retried. The backend's own
 * message (including a refusal) is shown as it is.
 */
export function useRequestPreview(body: AttendanceRequestBody | null) {
  const [settled, setSettled] = useState<AttendanceRequestBody | null>(null)
  const key = body ? JSON.stringify(body) : ''
  useEffect(() => {
    if (!body) return undefined
    const timer = window.setTimeout(() => setSettled(body), 350)
    return () => window.clearTimeout(timer)
    // `key` stands for the body's contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const query = useQuery({
    queryKey: ['time-requests-preview', settled],
    queryFn: () => api.hr.previewAttendanceRequest(settled as AttendanceRequestBody),
    enabled: body !== null && settled !== null,
    retry: false,
    staleTime: 0,
  })
  const current = body !== null && settled !== null && JSON.stringify(settled) === key
  return {
    preview: current ? (query.data ?? null) : null,
    isChecking: body !== null && (!current || query.isFetching),
    error: current && query.isError ? toUserMessage(query.error) : null,
  }
}

/**
 * Sends a request (`POST /hr/attendance/requests`). **An administrator's is approved at once**: one
 * the backend leaves pending is then approved (`…/{id}/approve`); if it refuses, the request stays
 * pending and the message says why. Never retried; on success the lists and the attendance are read
 * again.
 */
export function useCreateTimeRequest() {
  const queryClient = useQueryClient()
  const isAdmin = useIsAdmin()
  const mutation = useMutation({
    mutationFn: async (body: AttendanceRequestBody) => {
      const sent = await api.hr.createAttendanceRequest(body)
      const made = sent.request
      if (!isAdmin || made?.status !== 'pending') return sent
      try {
        const approved = await api.hr.attendanceRequestAction(made.id, 'approve')
        return {
          request: approved.request ?? { ...made, status: 'approved' },
          message: approved.message || sent.message,
        }
      } catch (error) {
        return {
          request: made,
          message: `Request sent, but not approved: ${toUserMessage(error)}`,
        }
      }
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['time-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['attendance'] }),
      ]),
  })
  return {
    send: mutation.mutateAsync,
    isSending: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}

export type TimeRequestAction = 'approve' | 'reject' | 'cancel'

/**
 * Approve, reject (a reason is required) or cancel one request. Never retried. The answer's request
 * replaces the row at once in every cached list, then the lists and the attendance are read again.
 */
export function useTimeRequestAction() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (request: { id: string; action: TimeRequestAction; reason?: string }) =>
      api.hr.attendanceRequestAction(request.id, request.action, request.reason),
    onSuccess: (answer) => {
      const next = answer.request
      if (next) {
        queryClient.setQueriesData<AttendanceRequestList>(
          { queryKey: ['time-requests'] },
          (old) =>
            old && Array.isArray(old.items)
              ? {
                  ...old,
                  items: old.items.map((item) =>
                    item.id === next.id
                      ? {
                          ...item,
                          ...next,
                          employeeName: next.employeeName || item.employeeName,
                          employeeCode: next.employeeCode || item.employeeCode,
                          workDate: next.workDate || item.workDate,
                          startTime: next.startTime || item.startTime,
                          endTime: next.endTime || item.endTime,
                          reason: next.reason || item.reason,
                          createdAt: next.createdAt || item.createdAt,
                        }
                      : item,
                  ),
                }
              : old,
        )
      }
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['time-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['attendance'] }),
      ])
    },
  })
  return {
    run: mutation.mutateAsync,
    isRunning: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}

/** One person HR can enter hours for. */
export interface StaffOption {
  /** The employee code, else the CRM user id — what `employee` takes. */
  ref: string
  name: string
}

/** The people HR can pick (`GET /users?status=active`), asked only while the form is open for HR. */
export function useStaffOptions(enabled: boolean) {
  const query = useQuery({
    queryKey: ['time-requests', 'staff-options'],
    queryFn: () => api.users.list({ page_size: 100, status: 'active' }),
    enabled,
    staleTime: 60_000,
  })
  const people: StaffOption[] = (query.data?.items ?? []).map((user) => {
    const code = (user.employee_code ?? user.employee?.employee_code ?? '').trim()
    return { ref: code || user.id, name: user.full_name || user.email }
  })
  return { people, isLoading: enabled && query.isPending }
}

/** The taps a day is missing; asked only for someone else's day (HR), when the window opens. */
export function useMissingTaps(employee: string, date: string) {
  const query = useQuery({
    queryKey: ['attendance', 'missing-taps', employee, date],
    queryFn: () => api.hr.attendanceMissingTaps(employee, date),
    enabled: employee !== '',
    staleTime: 0,
    gcTime: 0,
  })
  return {
    /** `null` until the answer arrives. */
    missing: query.data ?? null,
    error: query.isError ? toUserMessage(query.error) : null,
  }
}

/** Adds one tap (`POST /hr/attendance/punches`). Never retried; the attendance is read again. */
export function useAddPunch() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (body: AttendancePunchBody) => api.hr.addAttendancePunch(body),
    retry: false,
    // The day's missing taps are not asked again while the window is still sending.
    onSuccess: () =>
      queryClient.invalidateQueries({
        predicate: ({ queryKey }) =>
          queryKey[0] === 'attendance' && queryKey[1] !== 'missing-taps',
      }),
  })
  return {
    send: mutation.mutateAsync,
    isSending: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
  }
}
