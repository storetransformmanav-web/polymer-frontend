import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { LeaveListParams } from '../../../lib/api/leave.ts'

export type LeaveStatusTab = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'all'

export interface LeaveRequestFilters {
  search: string
  /** The status tab (the API's `status`; `all` sends none). */
  status: LeaveStatusTab
  /** A leave type's code ('' = every type). */
  leaveType: string
  /** Whole days, `YYYY-MM-DD` ('' = open). */
  from: string
  to: string
  page: number
  pageSize: number
}

/** It opens on **All requests**; the Pending card (or the Status filter) narrows it to what waits for a decision. */
export const DEFAULT_LEAVE_FILTERS: LeaveRequestFilters = {
  search: '',
  status: 'all',
  leaveType: '',
  from: '',
  to: '',
  page: 1,
  pageSize: 20,
}

export function toLeaveParams(filters: LeaveRequestFilters): LeaveListParams {
  const params: LeaveListParams = { page: filters.page, page_size: filters.pageSize }
  const search = filters.search.trim()
  if (search) params.search = search
  if (filters.status !== 'all') params.status = filters.status
  if (filters.leaveType) params.leave_type = filters.leaveType
  if (filters.from) params.date_from = filters.from
  if (filters.to) params.date_to = filters.to
  return params
}

export function hasActiveLeaveFilters(filters: LeaveRequestFilters): boolean {
  return (
    filters.search.trim() !== '' ||
    filters.status !== DEFAULT_LEAVE_FILTERS.status ||
    filters.leaveType !== '' ||
    filters.from !== '' ||
    filters.to !== ''
  )
}

/**
 * Every employee's leave (`GET /hr/leave`, HR and administrators; `enabled` is false for anyone else, so nothing is asked): the filters, paging and the query
 * behind them. Each distinct query is cached and the previous rows stay on screen while the next
 * loads. A refusal (403 for anyone else) is shown as the backend's own message.
 */
export function useLeaveRequests(enabled = true) {
  const [filters, setFilters] = useState(DEFAULT_LEAVE_FILTERS)
  const params = toLeaveParams(filters)

  const query = useQuery({
    queryKey: ['leave', 'list', params],
    queryFn: () => api.hr.leaveList(params),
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
    hasFilters: hasActiveLeaveFilters(filters),
    /** Anything other than an explicit page change sends the list back to page 1. */
    setFilters: (changes: Partial<LeaveRequestFilters>) =>
      setFilters((current) => ({
        ...current,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      })),
    resetFilters: () =>
      setFilters((current) => ({ ...DEFAULT_LEAVE_FILTERS, pageSize: current.pageSize })),
    retry: () => void query.refetch(),
  }
}
