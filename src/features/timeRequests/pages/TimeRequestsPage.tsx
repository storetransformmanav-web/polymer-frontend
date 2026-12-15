import { useEffect, useState } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import {
  CheckCircleIcon,
  ClockIcon,
  ListIcon,
  PlusIcon,
  SearchIcon,
  XCircleIcon,
} from '../../../components/ui/icons.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { KpiCards, type Kpi } from '../../../components/ui/KpiCards.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import { useIsAdminOrHr } from '../../../hooks/useAccess.ts'
import type { AttendanceRequest } from '../../../lib/api/attendanceRequests.ts'
import { TimeRequestActionDialog } from '../components/TimeRequestActionDialog.tsx'
import { TimeRequestDialog } from '../components/TimeRequestDialog.tsx'
import { TimeRequestList } from '../components/TimeRequestList.tsx'
import {
  useTimeRequestList,
  type RequestStatusTab,
  type TimeRequestAction,
} from '../hooks/useTimeRequests.ts'

const NOTICE_MS = 8000
const CARD =
  'border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-72 lg:flex-1'
const count = (value: number | null | undefined) =>
  value == null ? '—' : value.toLocaleString('en-GB')

type Tab = 'mine' | 'all'

/**
 * HRMS → Hours requests. Everyone sees **My requests** (their own manual-hours requests, with
 * Request hours and Cancel); HR and administrators get a second tab, **All employees**, with every
 * request — Approve and Reject on each waiting one (the backend's `can_decide`), the status counts
 * as cards, a search box, and Add hours for an employee (approved at once). Every word, total and
 * button is the backend's.
 */
export function TimeRequestsPage() {
  const canReview = useIsAdminOrHr()
  const [tab, setTab] = useState<Tab>('mine')
  const showing: Tab = canReview ? tab : 'mine'
  const mine = useTimeRequestList('mine', true)
  const all = useTimeRequestList('all', canReview)
  const view = showing === 'mine' ? mine : all
  const [searchDraft, setSearchDraft] = useDebouncedField(view.filters.search, (search) =>
    view.setFilters({ search }),
  )
  const [requesting, setRequesting] = useState<'self' | 'pick' | null>(null)
  const [acting, setActing] = useState<{
    item: AttendanceRequest
    action: TimeRequestAction
  } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  const counts = view.data?.counts ?? null
  const statusCard = (
    status: RequestStatusTab,
    label: string,
    hint: string,
    icon: Kpi['icon'],
    tone?: Kpi['tone'],
  ): Kpi => ({
    label,
    value: count(counts?.[status]),
    info: hint,
    icon,
    tone,
    active: view.filters.status === status,
    onClick: () => view.setFilters({ status }),
  })
  const cards: Kpi[] = [
    statusCard('all', 'All requests', 'Every request', ListIcon),
    statusCard('approved', 'Approved', 'Hours that were added', CheckCircleIcon, 'good'),
    statusCard(
      'rejected',
      'Rejected',
      'Requests that were refused',
      XCircleIcon,
      'danger',
    ),
    statusCard('pending', 'Pending', 'Waiting for a decision', ClockIcon, 'warning'),
    statusCard('cancelled', 'Cancelled', 'Withdrawn requests', XCircleIcon),
  ]

  const pending = all.data?.counts.pending
  const tabs: { id: Tab; label: string }[] = [
    { id: 'mine', label: 'My requests' },
    {
      id: 'all',
      label:
        pending != null && pending > 0
          ? `All employees (${pending.toLocaleString('en-GB')} pending)`
          : 'All employees',
    },
  ]

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <HeaderRefresh visible refreshing={view.isFetching} onRefresh={view.retry} />
      <KpiCards compact items={cards} />

      {canReview && (
        <div
          role="tablist"
          aria-label="Hours request sections"
          className="border-border flex shrink-0 gap-1 overflow-x-auto overflow-y-hidden border-b"
        >
          {tabs.map((item) => {
            const selected = item.id === showing
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => {
                  setNotice(null)
                  setTab(item.id)
                }}
                className={`-mb-px shrink-0 cursor-pointer border-0 border-b-2 bg-transparent px-3 py-2.5 text-[0.85rem] font-semibold whitespace-nowrap transition-colors ${
                  selected
                    ? 'border-accent text-text'
                    : 'text-text-muted hover:text-text border-transparent'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      )}

      <div className="relative flex flex-col gap-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {notice && <FormMessage tone="success">{notice}</FormMessage>}

        <section
          aria-label={showing === 'mine' ? 'My hours requests' : 'All hours requests'}
          className={CARD}
        >
          <div
            aria-hidden="true"
            className={`bg-accent absolute inset-x-0 top-0 z-[2] h-0.5 transition-opacity duration-200 ${
              view.isFetching && !view.isPending
                ? 'animate-pulse opacity-100'
                : 'opacity-0'
            }`}
          />
          <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
            <h1 className="m-0 text-[1rem] font-semibold">
              {showing === 'mine' ? 'My requests' : 'All employees'}
            </h1>
            <div className="flex flex-wrap items-center gap-3">
              <label className="relative block">
                <span className="sr-only">Search requests</span>
                <SearchIcon
                  width={15}
                  height={15}
                  className="text-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                />
                <input
                  type="search"
                  maxLength={100}
                  value={searchDraft}
                  placeholder={
                    showing === 'mine' ? 'Search reason' : 'Search name or reason'
                  }
                  onChange={(event) => setSearchDraft(event.target.value)}
                  className="border-border bg-surface text-text focus:border-accent h-10 w-56 rounded-lg border pr-3 pl-9 text-[0.85rem] outline-none"
                />
              </label>
              {showing === 'all' && (
                <button
                  type="button"
                  onClick={() => {
                    setNotice(null)
                    setRequesting('pick')
                  }}
                  className="border-border bg-bg text-text hover:border-accent hover:text-accent inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-4 text-[0.85rem] font-semibold transition-colors"
                >
                  <PlusIcon width={16} height={16} />
                  Add hours for an employee
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setNotice(null)
                  setRequesting('self')
                }}
                className="bg-accent text-accent-contrast hover:bg-accent-hover inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border-none px-4 text-[0.85rem] font-semibold shadow-sm transition-colors"
              >
                <ClockIcon width={16} height={16} />
                Request hours
              </button>
            </div>
          </div>
          <HighlightQuery query={view.filters.search}>
            <TimeRequestList
              mode={showing}
              items={view.items}
              isPending={view.isPending}
              error={view.error}
              hasFilters={view.hasFilters}
              isStale={view.isShowingPrevious}
              onAction={(item, action) => {
                setNotice(null)
                setActing({ item, action })
              }}
              onRetry={view.retry}
              onClearFilters={view.resetFilters}
            />
          </HighlightQuery>
          {view.data && view.data.total > 0 && (
            <PaginationFooter
              page={view.data.page}
              pageSize={view.filters.pageSize}
              total={view.data.total}
              totalPages={view.data.totalPages}
              onPageChange={(page) => view.setFilters({ page })}
              onPageSizeChange={(pageSize) => view.setFilters({ pageSize })}
            />
          )}
        </section>
      </div>

      {requesting && (
        <TimeRequestDialog
          employee={requesting === 'pick' ? { mode: 'pick' } : undefined}
          onClose={() => setRequesting(null)}
          onDone={(message) => {
            setRequesting(null)
            setNotice(message || 'Request sent.')
          }}
        />
      )}
      {acting && (
        <TimeRequestActionDialog
          key={`${acting.action}-${acting.item.id}`}
          item={acting.item}
          action={acting.action}
          onClose={() => setActing(null)}
          onDone={(message) => {
            setActing(null)
            setNotice(message || 'Done.')
          }}
        />
      )}
    </div>
  )
}
