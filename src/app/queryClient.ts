import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '../lib/api/ApiError.ts'

/** The API client already tried these GETs three times (see `lib/api/client.ts`). */
const RETRIED_BY_CLIENT = new Set([502, 503, 504])

/**
 * Retry a failed query once — but only when trying again could help and nobody has tried yet.
 * A 4xx (no permission, not found, bad filter) gets the same answer every time; a dropped
 * connection and a 502/503/504 were already retried by the API client, so retrying them here
 * would turn one failure into six requests; a timeout is never retried; and an answer in an
 * unexpected form will be in the same form again. Other server errors are tried once more.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError) {
    const { status } = error
    if (status === undefined || status < 500 || RETRIED_BY_CLIENT.has(status)) {
      return false
    }
  } else if (error instanceof Error && error.name === 'ZodError') {
    return false
  }
  return failureCount < 1
}

/** Queries holding pay, employment or personal records, by the start of their key. */
const SENSITIVE_QUERIES = [
  'payroll',
  'profile',
  'users',
  'user-details',
  'user-activity',
  'attendance',
  'leave',
  'time-requests',
]

/** How long such a record stays in memory once no screen is showing it (the usual is 5 min). */
const SENSITIVE_GC_MS = 60_000

/**
 * Single QueryClient for the app. Server-state defaults (staleTime,
 * retry) live here — feature `hooks/use*.ts` files should rely on
 * these rather than overriding them per-query unless there's a
 * specific reason. Coming back to the window does **not** re-read what is on
 * screen (every switch of tab would repeat the page's requests): data is read
 * when a page is opened, a filter changes, something is saved, or Refresh is
 * pressed. The whole cache is cleared when the session ends (see `store.ts`).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: shouldRetry,
      refetchOnWindowFocus: false,
    },
  },
})

for (const key of SENSITIVE_QUERIES) {
  queryClient.setQueryDefaults([key], { gcTime: SENSITIVE_GC_MS })
}
