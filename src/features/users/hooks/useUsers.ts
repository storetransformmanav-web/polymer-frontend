import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import {
  api,
  type UserListParams,
  type UserStatus,
  type UserType,
} from '../../../lib/api/endpoints.ts'

export interface UserFilters {
  search: string
  /** A role name from the roles list ('' = every role). */
  role: string
  status: UserStatus | ''
  /** The tab above the table. */
  userType: UserType
  /** Only the users still waiting for their welcome email ("View them"). */
  welcomePending: boolean
  page: number
  pageSize: number
}

export const DEFAULT_USER_FILTERS: UserFilters = {
  search: '',
  role: '',
  status: '',
  userType: 'live',
  welcomePending: false,
  page: 1,
  pageSize: 25,
}

/** Filters → the query parameters the API understands (empty ones omitted). */
export function toUserParams(filters: UserFilters): UserListParams {
  const params: UserListParams = { page: filters.page, page_size: filters.pageSize }

  const search = filters.search.trim()
  if (search) params.search = search
  if (filters.role) params.role = filters.role
  if (filters.status) params.status = filters.status
  params.user_type = filters.userType
  if (filters.welcomePending) params.welcome = 'pending'

  return params
}

/**
 * The query that yields one status tab's count: the same narrowing filters
 * (search, role) with that status, one row per page — only `total` is read.
 */
export function statusCountFilters(
  filters: UserFilters,
  status: UserFilters['status'],
): UserFilters {
  return { ...filters, status, page: 1, pageSize: 1 }
}

/** True when any narrowing filter (not paging) is applied. */
export function hasActiveUserFilters(filters: UserFilters): boolean {
  return (
    filters.search.trim() !== '' ||
    filters.role !== '' ||
    filters.status !== '' ||
    filters.welcomePending
  )
}

/**
 * The Users list: filters, paging and the query behind them. Each distinct
 * query is cached (TanStack Query), and while a new page or filter loads the
 * previous rows stay on screen instead of blanking the table.
 */
export function useUsers(scopedRoles?: string[] | null) {
  const [chosen, setFilters] = useState(DEFAULT_USER_FILTERS)
  // An `hr` user sees only some roles: nothing is preselected (All Roles), a chosen role must be
  // one of theirs, and the list waits until those roles are known so the page can drop any row of
  // another role.
  const role = scopedRoles && !scopedRoles.includes(chosen.role) ? '' : chosen.role
  const filters = { ...chosen, role }
  const params = toUserParams(filters)

  const query = useQuery({
    queryKey: ['users', params],
    queryFn: () => api.users.list(params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    enabled: !scopedRoles || scopedRoles.length > 0,
  })

  return {
    filters,
    data: query.data ?? null,
    items: query.data?.items ?? [],
    /** Nothing to show yet (first load). */
    isPending: query.isPending,
    /** A request is in flight (first load, a new page/filter, or a refresh). */
    isFetching: query.isFetching,
    /** The rows on screen belong to the previous query while the new one loads. */
    isShowingPrevious: query.isPlaceholderData,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    hasFilters: hasActiveUserFilters(chosen),

    /** Anything other than an explicit page change sends the user back to page 1. */
    setFilters: (changes: Partial<UserFilters>) =>
      setFilters((current) => ({
        ...current,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      })),
    /** "Clear all": drops every narrowing filter, keeps the page size and the tab. */
    resetFilters: () =>
      setFilters((current) => ({
        ...DEFAULT_USER_FILTERS,
        pageSize: current.pageSize,
        userType: current.userType,
      })),
    retry: () => void query.refetch(),
  }
}
