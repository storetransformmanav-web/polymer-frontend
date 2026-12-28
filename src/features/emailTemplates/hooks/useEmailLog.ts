import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../../lib/api/endpoints.ts'
import type { EmailLogParams } from '../../../lib/api/emailLog.ts'

export interface EmailLogFilters {
  status: '' | 'sent' | 'failed'
  kind: string
  search: string
  sentBy: string
  from: string
  to: string
  page: number
  pageSize: number
}

export const DEFAULT_EMAIL_LOG_FILTERS: EmailLogFilters = {
  status: '',
  kind: '',
  search: '',
  sentBy: '',
  from: '',
  to: '',
  page: 1,
  pageSize: 25,
}

/** The query the backend takes; empty filters are left out. */
export function toEmailLogParams(filters: EmailLogFilters): EmailLogParams {
  const params: EmailLogParams = { page: filters.page, page_size: filters.pageSize }
  if (filters.status) params.status = filters.status
  if (filters.kind) params.kind = filters.kind
  if (filters.search.trim()) params.search = filters.search.trim()
  if (filters.sentBy) params.sent_by = filters.sentBy
  if (filters.from) params.from = filters.from
  if (filters.to) params.to = filters.to
  return params
}

/** Whether anything but paging narrows the log. */
export function hasEmailLogFilters(filters: EmailLogFilters) {
  return Boolean(
    filters.status ||
    filters.kind ||
    filters.search.trim() ||
    filters.sentBy ||
    filters.from ||
    filters.to,
  )
}

/** The log's filters and its page, read when the tab is opened (nothing before). */
export function useEmailLog(enabled: boolean) {
  const [filters, setFilters] = useState(DEFAULT_EMAIL_LOG_FILTERS)
  const params = toEmailLogParams(filters)
  const query = useQuery({
    queryKey: ['email-log', 'list', params],
    queryFn: () => api.emailLog.list(params),
    enabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  })
  // A narrower filter goes back to page 1; paging alone keeps the filters.
  const change = (changes: Partial<EmailLogFilters>) =>
    setFilters((now) => ({ ...now, page: 1, ...changes }))
  return {
    filters,
    change,
    reset: () =>
      setFilters((now) => ({ ...DEFAULT_EMAIL_LOG_FILTERS, pageSize: now.pageSize })),
    query,
  }
}

/** The kinds of email, asked for only once the Filters grid is opened. */
export function useEmailLogTypes(enabled: boolean) {
  return useQuery({
    queryKey: ['email-log', 'types'],
    queryFn: () => api.emailLog.types(),
    enabled,
    staleTime: 5 * 60_000,
  })
}

/** The people for the "Sent by" filter (names only), asked for only once the grid is opened. */
export function useEmailLogSenders(enabled: boolean) {
  return useQuery({
    queryKey: ['email-log', 'senders'],
    queryFn: () => api.users.list({ page_size: 100 }),
    enabled,
    staleTime: 5 * 60_000,
  })
}

/** One email with its HTML copy, asked for when its panel opens. */
export function useEmailLogDetail(id: string | number | null) {
  return useQuery({
    queryKey: ['email-log', 'item', id],
    queryFn: () => api.emailLog.detail(id as string | number),
    enabled: id !== null,
    staleTime: 60_000,
    retry: false,
  })
}
