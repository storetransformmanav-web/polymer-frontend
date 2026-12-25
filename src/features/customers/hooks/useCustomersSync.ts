import { useMutation, useQueries } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ALL_SHOPS, shopLabel, shopValue } from '../../../app/store/shopSlice.ts'
import { useNotify, useNotifyResult } from '../../../hooks/useNotifications.ts'
import { useShops } from '../../../hooks/useShops.ts'
import { plainReason } from '../../../lib/errorDetail.ts'
import { isRefusal, toUserMessage } from '../../../lib/api/ApiError.ts'
import { api, type SyncRun } from '../../../lib/api/endpoints.ts'
import { useRefreshCustomerList } from './useRefreshCustomerList.ts'
import { SYNC_LIST_REFRESH_MS } from '../../../lib/polling.ts'

export type CustomersSyncPhase = 'idle' | 'running' | 'done' | 'failed'

/** How often the run is checked while it is going. */
const POLL_MS = 3000
/** How long to wait for the backend to show the run it was just asked to start. */
const WAIT_FOR_RUN_MS = 60_000
/** A sync that has not finished after this long is no longer followed. */
const GIVE_UP_MS = 15 * 60_000
/** How long the result (or the error) stays beside the button before it goes away. */
const SHOW_RESULT_MS = 20_000
/** Tolerance for the server's clock being a little behind this browser's. */
const CLOCK_SLACK_MS = 15_000

const isFinished = (run: SyncRun) =>
  Boolean(run.finished_at) || /complete|success|done|finish|fail|error/i.test(run.status)
const isFailed = (run: SyncRun) => /fail|error/i.test(run.status)

/** The newest run that began at or after `since` — i.e. the one this click started. */
function runSince(runs: SyncRun[] | undefined, since: number): SyncRun | undefined {
  return (runs ?? [])
    .filter((run) => Date.parse(run.started_at) >= since - CLOCK_SLACK_MS)
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))[0]
}

/**
 * Syncing the customers of a store from Shopify (`POST /sync/customers`), and following the
 * run (`GET /sync/status?entity=customers`) until it ends.
 *
 * The sync runs in the background on the server, so the button answers at once: it starts,
 * shows the progress read from the run's status, and keeps the customers list refreshing
 * quietly while the run goes (each time its progress moved), so customers appear as the server
 * saves them. When the run finishes the list — and the role counts already asked for — are
 * re-read. With "All shops" selected every connected, active store is synced, one after the
 * other (the API's own default would cover only one store); with one store selected, just
 * that one. Starting is never retried (a repeat would start a second run).
 */
export function useCustomersSync() {
  const { shops, selected, status: shopsStatus } = useShops()
  const refreshList = useRefreshCustomerList()
  const notify = useNotify()
  const [tracked, setTracked] = useState<{ shops: string[]; startedAt: number } | null>(
    null,
  )
  const [startError, setStartError] = useState<string | null>(null)

  const targets = useMemo(() => {
    if (selected === ALL_SHOPS) {
      return shops.filter((shop) => shop.connected && shop.is_active)
    }
    return shops.filter((shop) => shopValue(shop) === selected)
  }, [shops, selected])

  const start = useMutation({
    mutationFn: async ({ keys, days }: { keys: string[]; days: number | null }) => {
      const startedAt = Date.now()
      const started: string[] = []
      let failure: string | null = null
      // One store after another: a failure stops there but keeps the ones already started.
      for (const key of keys) {
        try {
          await api.sync.triggerCustomers({ shop: key, days })
          started.push(key)
        } catch (error) {
          failure = toUserMessage(error)
          break
        }
      }
      return { started, failure, startedAt }
    },
    onMutate: () => setStartError(null),
    onSuccess: ({ started, failure, startedAt }) => {
      setStartError(failure)
      if (failure) {
        notify({
          key: `customers-sync-start:${startedAt}`,
          tone: 'danger',
          title: 'Customers sync could not start',
          detail: failure,
        })
      }
      if (started.length > 0) setTracked({ shops: started, startedAt })
    },
  })

  const startedAt = tracked?.startedAt ?? 0
  const queries = useQueries({
    queries: (tracked?.shops ?? []).map((shop) => ({
      queryKey: ['sync-status', 'customers', shop, startedAt] as const,
      queryFn: () => api.sync.status({ entity: 'customers', limit: 3, shop }),
      staleTime: 0,
      refetchInterval: (query: {
        state: { data: SyncRun[] | undefined; error: unknown }
      }) => {
        // Refused (signed out, no permission, rate limit): stop asking.
        if (isRefusal(query.state.error)) return false
        const run = runSince(query.state.data, startedAt)
        const age = Date.now() - startedAt
        if (!run) return age < WAIT_FOR_RUN_MS ? POLL_MS : false
        return !isFinished(run) && age < GIVE_UP_MS ? POLL_MS : false
      },
    })),
  })

  // The backend may take a moment to show the run it was asked to start; after a while stop waiting.
  const [waitedOutFor, setWaitedOutFor] = useState<number | null>(null)
  useEffect(() => {
    if (!tracked) return undefined
    const timer = window.setTimeout(
      () => setWaitedOutFor(tracked.startedAt),
      WAIT_FOR_RUN_MS,
    )
    return () => window.clearTimeout(timer)
  }, [tracked])

  const runs = queries.map((query) => runSince(query.data, startedAt))
  const refusal = queries.map((query) => query.error).find(isRefusal)
  const waiting =
    !refusal &&
    tracked !== null &&
    runs.some((run) => !run) &&
    waitedOutFor !== tracked.startedAt
  const running = !refusal && (waiting || runs.some((run) => run && !isFinished(run)))
  const failedRun = runs.find((run) => run && isFailed(run))

  const phase: CustomersSyncPhase = !tracked
    ? 'idle'
    : running
      ? 'running'
      : failedRun || refusal
        ? 'failed'
        : 'done'
  // Counts as read from the runs (not known until a run shows up).
  const processed = runs.reduce((sum, run) => sum + (run?.records_read ?? 0), 0)
  const saved = runs.reduce((sum, run) => sum + (run?.records_written ?? 0), 0)
  const sawRun = runs.some(Boolean)

  // While the run goes, show what it has saved so far: refresh the list each time its progress moved.
  const lastProgress = useRef('')
  const lastRead = useRef(0)
  useEffect(() => {
    if (tracked) return
    lastProgress.current = ''
    lastRead.current = 0
  }, [tracked])
  useEffect(() => {
    if (phase !== 'running') return
    const progress = `${processed}:${saved}`
    if (progress === '0:0' || progress === lastProgress.current) return
    // Progress moves every few seconds; the list does not need reading that often.
    if (Date.now() - lastRead.current < SYNC_LIST_REFRESH_MS) return
    lastProgress.current = progress
    lastRead.current = Date.now()
    refreshList()
  }, [phase, processed, saved, refreshList])

  // The run ended: refresh what is on screen (once), then stop showing the result after a while.
  const refreshedFor = useRef<number | null>(null)
  const refused = Boolean(refusal)
  useEffect(() => {
    if (!tracked || (phase !== 'done' && phase !== 'failed')) return undefined
    if (refreshedFor.current !== tracked.startedAt) {
      refreshedFor.current = tracked.startedAt
      // After a refusal nothing else is asked for.
      if (!refused) refreshList()
    }
    const timer = window.setTimeout(() => {
      setTracked(null)
      // A message from a store that could not start goes with it.
      setStartError(null)
    }, SHOW_RESULT_MS)
    return () => window.clearTimeout(timer)
  }, [phase, tracked, refused, refreshList])

  // A start that failed outright (nothing started) clears itself after a while too.
  useEffect(() => {
    if (!startError || tracked) return undefined
    const timer = window.setTimeout(() => setStartError(null), SHOW_RESULT_MS)
    return () => window.clearTimeout(timer)
  }, [startError, tracked])

  const error =
    startError ??
    (phase === 'failed'
      ? refusal
        ? toUserMessage(refusal)
        : plainReason(failedRun?.error ?? 'The sync failed.')
      : null)

  // The bell keeps the result after the pill beside the button has gone.
  const savedCount = sawRun ? saved : null
  useNotifyResult(
    !tracked || (phase !== 'done' && phase !== 'failed')
      ? null
      : phase === 'failed'
        ? {
            key: `customers-sync:${tracked.startedAt}`,
            tone: 'danger',
            title: 'Customers sync failed',
            detail: error ?? '',
          }
        : {
            key: `customers-sync:${tracked.startedAt}`,
            tone: 'success',
            title: 'Customers sync finished',
            detail:
              savedCount === null
                ? 'The sync was started.'
                : `${savedCount.toLocaleString('en-GB')} ${savedCount === 1 ? 'customer' : 'customers'} saved.`,
          },
  )

  return {
    /** The stores that would be synced now (the selected one, or every visible store). */
    targets: targets.map((shop) => ({ key: shopValue(shop), label: shopLabel(shop) })),
    /** The store list has loaded (so there is something to sync). */
    ready: shopsStatus === 'ready' && targets.length > 0,
    phase,
    /** Customers processed so far (while running); null-safe sum over the stores. */
    processed,
    /** Customers saved (when done); null if the run never showed up. */
    saved: savedCount,
    error,
    isStarting: start.isPending,
    /** `days` = the last days to bring in, or `null` for every customer. */
    start: (days: number | null) =>
      start.mutate({ keys: targets.map((shop) => shopValue(shop)), days }),
  }
}
