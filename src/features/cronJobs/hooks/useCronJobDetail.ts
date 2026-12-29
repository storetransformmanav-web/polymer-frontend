import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError, toUserMessage } from '../../../lib/api/ApiError.ts'
import type { CronJobDetailParams, CronRunStatus } from '../../../lib/api/cronJobs.ts'
import { api } from '../../../lib/api/endpoints.ts'

export interface CronRunFilters {
  /** '' = every status. */
  status: '' | CronRunStatus
  /** false = leave out manual test calls. */
  includeTests: boolean
  /** Whole days (`YYYY-MM-DD`), either end may be empty. */
  from: string
  to: string
  page: number
  pageSize: number
}

export const DEFAULT_CRON_RUN_FILTERS: CronRunFilters = {
  status: '',
  includeTests: true,
  from: '',
  to: '',
  page: 1,
  pageSize: 25,
}

export function toRunParams(filters: CronRunFilters): CronJobDetailParams {
  const params: CronJobDetailParams = { page: filters.page, page_size: filters.pageSize }
  if (filters.status) params.status = filters.status
  if (!filters.includeTests) params.include_tests = false
  if (filters.from) params.from = filters.from
  if (filters.to) params.to = filters.to
  return params
}

export const hasRunFilters = (filters: CronRunFilters) =>
  filters.status !== '' ||
  !filters.includeTests ||
  filters.from !== '' ||
  filters.to !== ''

/** One job and the log of its calls (`GET /cron-jobs/{key}`), with the tabs and filters of its page. */
export function useCronJobDetail(key: string) {
  const [filters, setFilters] = useState(DEFAULT_CRON_RUN_FILTERS)
  const params = toRunParams(filters)
  const query = useQuery({
    queryKey: ['cron-jobs', 'detail', key, params],
    queryFn: () => api.cronJobs.detail(key, params),
    enabled: key !== '',
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    retry: (count, error) => !(error instanceof ApiError) && count < 1,
  })
  const missing = query.error instanceof ApiError && query.error.status === 404
  return {
    filters,
    detail: query.data ?? null,
    isPending: query.isPending,
    isFetching: query.isFetching,
    isShowingPrevious: query.isPlaceholderData,
    notFound: missing,
    error: query.isError && !query.data && !missing ? toUserMessage(query.error) : null,
    hasFilters: hasRunFilters(filters),
    /** Anything but an explicit page change goes back to page 1. */
    setFilters: (changes: Partial<CronRunFilters>) =>
      setFilters((current) => ({
        ...current,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      })),
    resetFilters: () =>
      setFilters((current) => ({
        ...DEFAULT_CRON_RUN_FILTERS,
        pageSize: current.pageSize,
      })),
    retry: () => void query.refetch(),
  }
}
