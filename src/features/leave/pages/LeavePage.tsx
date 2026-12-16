import { useEffect, useState } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import {
  CheckCircleIcon,
  ClockIcon,
  ListIcon,
  PlusIcon,
  XCircleIcon,
} from '../../../components/ui/icons.tsx'
import { KpiCards, type Kpi } from '../../../components/ui/KpiCards.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { useCanSeeAllLeave, useIsAdminOrHr } from '../../../hooks/useAccess.ts'
import type { LeaveItem } from '../../../lib/api/leave.ts'
import { LeaveActionDialog } from '../components/LeaveActionDialog.tsx'
import { LeaveApplyDialog } from '../components/LeaveApplyDialog.tsx'
import { LeaveAssignDialog } from '../components/LeaveAssignDialog.tsx'
import { LeaveBalanceCard } from '../components/LeaveBalanceCard.tsx'
import { LeaveExport } from '../components/LeaveExport.tsx'
import { LeaveList } from '../components/LeaveList.tsx'
import { LeaveToolbar } from '../components/LeaveToolbar.tsx'
import {
  toLeaveParams,
  useLeaveRequests,
  type LeaveStatusTab,
} from '../hooks/useLeaveRequests.ts'
import type { LeaveAction } from '../hooks/useLeaveWrites.ts'
import { useMyLeave } from '../hooks/useMyLeave.ts'
import { yearOptions } from '../utils/format.ts'

const NOTICE_MS = 8000
const CARD =
  'border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:flex-1'

type Tab = 'mine' | 'all'

const count = (value: number | null | undefined) =>
  value == null ? '—' : value.toLocaleString('en-GB')

/** The thin bar at the top of a card while a refresh runs behind the rows already on screen. */
function ActivityBar({ active }: { active: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`bg-accent absolute inset-x-0 top-0 z-[2] h-0.5 transition-opacity duration-200 ${
        active ? 'animate-pulse opacity-100' : 'opacity-0'
      }`}
    />
  )
}

/**
 * HRMS → Leave, one page for everyone. Figure cards on top, then — for HR, administrators and
 * Finance only —
 * two tabs: **My leave** (own balances, Apply for leave, own requests with Cancel) and **All
 * employees** (everyone's requests, Pending first, with ✓ Approve / ✕ Reject). Anyone else sees just
 * their own leave, with no tabs and no request for everyone's. The cards follow the tab: the
 * balances on My leave, the status counts (which are also filters) on All employees. Every word,
 * balance and button comes from the backend's answers.
 */
export function LeavePage() {
  const canReview = useIsAdminOrHr()
  const canSeeAll = useCanSeeAllLeave()
  const [tab, setTab] = useState<Tab>('mine')
  const showing: Tab = canSeeAll ? tab : 'mine'

  const [year, setYear] = useState(() => new Date().getFullYear())
  const mine = useMyLeave(year)
  const requests = useLeaveRequests(canSeeAll)
  const [applying, setApplying] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [acting, setActing] = useState<{ item: LeaveItem; action: LeaveAction } | null>(
    null,
  )
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  const { filters } = requests
  const counts = requests.data?.counts ?? null

  // My leave filters its own rows in the browser (the API returns the whole year); the cards
  // count them. All employees uses the backend's counts and filters.
  const [mineStatus, setMineStatus] = useState<LeaveStatusTab>('all')
  const myItems = mine.data?.items ?? []
  const myCounts: Record<LeaveStatusTab, number | null> = {
    all: mine.data ? myItems.length : null,
    pending: mine.data ? myItems.filter((i) => i.status === 'pending').length : null,
    approved: mine.data ? myItems.filter((i) => i.status === 'approved').length : null,
    rejected: mine.data ? myItems.filter((i) => i.status === 'rejected').length : null,
    cancelled: mine.data ? myItems.filter((i) => i.status === 'cancelled').length : null,
  }
  const myShown =
    mineStatus === 'all' ? myItems : myItems.filter((i) => i.status === mineStatus)

  const statusCard = (
    status: LeaveStatusTab,
    label: string,
    hint: string,
    icon: Kpi['icon'],
    tone?: Kpi['tone'],
  ): Kpi => ({
    label,
    value: count(showing === 'mine' ? myCounts[status] : counts?.[status]),
    info: hint,
    icon,
    tone,
    active: (showing === 'mine' ? mineStatus : filters.status) === status,
    onClick: () =>
      showing === 'mine' ? setMineStatus(status) : requests.setFilters({ status }),
  })
  // The same five cards on both tabs, in this order.
  const cards: Kpi[] = [
    statusCard('all', 'All requests', 'Every request', ListIcon),
    statusCard(
      'approved',
      'Approved',
      'Leave that was approved',
      CheckCircleIcon,
      'good',
    ),
    statusCard('rejected', 'Rejected', 'Leave that was refused', XCircleIcon, 'danger'),
    statusCard('pending', 'Pending', 'Waiting for a decision', ClockIcon, 'warning'),
    statusCard('cancelled', 'Cancelled', 'Withdrawn requests', XCircleIcon),
  ]

  const pendingCount = counts?.pending
  const tabs: { id: Tab; label: string }[] = [
    { id: 'mine', label: 'My leave' },
    {
      id: 'all',
      label:
        pendingCount != null && pendingCount > 0
          ? `All employees (${pendingCount.toLocaleString('en-GB')} pending)`
          : 'All employees',
    },
  ]

  const ask = (item: LeaveItem, action: LeaveAction) => {
    setNotice(null)
    setActing({ item, action })
  }
  const refreshing = showing === 'mine' ? mine.isFetching : requests.isFetching
  const retry = showing === 'mine' ? mine.retry : requests.retry

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <HeaderRefresh visible refreshing={refreshing} onRefresh={retry} />

      {/* The compact cards of the Orders page: small type, the caption in an (i) after the title. */}
      {cards.length > 0 && <KpiCards compact items={cards} />}

      {canSeeAll && (
        <div
          role="tablist"
          aria-label="Leave sections"
          className="border-border flex shrink-0 gap-1 overflow-x-auto overflow-y-hidden border-b"
        >
          {tabs.map((item) => {
            const selected = item.id === showing
            return (
              <button
                key={item.id}
                id={`leave-tab-${item.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls="leave-tabpanel"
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

      <div
        id="leave-tabpanel"
        role={canSeeAll ? 'tabpanel' : undefined}
        aria-labelledby={canSeeAll ? `leave-tab-${showing}` : undefined}
        // On a window too short for the table this area scrolls, rather than squashing the table.
        className="relative flex flex-col gap-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
      >
        {notice && <FormMessage tone="success">{notice}</FormMessage>}

        {showing === 'mine' ? (
          <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1 lg:flex-row">
            <section aria-label="My leave" className={`${CARD} lg:min-h-0 lg:min-w-0`}>
              <ActivityBar active={mine.isFetching && !mine.isPending} />
              <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
                <h1 className="m-0 text-[1rem] font-semibold">My leave</h1>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-28">
                    <SelectField
                      compact
                      inline
                      id="leave-year"
                      label="Year"
                      value={String(year)}
                      options={yearOptions().map((value) => ({ value, label: value }))}
                      onChange={(value) => setYear(Number(value))}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNotice(null)
                      setApplying(true)
                    }}
                    className="bg-accent text-accent-contrast hover:bg-accent-hover inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border-none px-4 text-[0.85rem] font-semibold shadow-sm transition-colors"
                  >
                    <PlusIcon width={16} height={16} />
                    Apply for leave
                  </button>
                </div>
              </div>
              <LeaveList
                mode="mine"
                items={myShown}
                isPending={mine.isPending}
                error={mine.error}
                hasFilters={mineStatus !== 'all'}
                isStale={mine.isShowingPrevious}
                onAction={ask}
                onRetry={mine.retry}
                onClearFilters={() => setMineStatus('all')}
              />
            </section>
            <LeaveBalanceCard
              balances={mine.data?.balances ?? []}
              year={year}
              isPending={mine.isPending}
            />
          </div>
        ) : (
          <>
            <LeaveToolbar
              filters={filters}
              counts={counts}
              leaveTypes={
                requests.data?.leaveTypes.length
                  ? requests.data.leaveTypes
                  : (mine.data?.leaveTypes ?? [])
              }
              hasFilters={requests.hasFilters}
              onChange={requests.setFilters}
              onReset={requests.resetFilters}
              onAssign={
                canReview
                  ? () => {
                      setNotice(null)
                      setAssigning(true)
                    }
                  : undefined
              }
              exportControl={<LeaveExport params={toLeaveParams(filters)} />}
            />
            <section
              aria-label="All employees' leave requests"
              // Never shorter than a few rows, even with the Filters grid open.
              className={`${CARD} lg:min-h-72`}
            >
              <ActivityBar active={requests.isFetching && !requests.isPending} />
              <HighlightQuery query={filters.search}>
                <LeaveList
                  mode="requests"
                  items={requests.items}
                  isPending={requests.isPending}
                  error={requests.error}
                  hasFilters={requests.hasFilters}
                  isStale={requests.isShowingPrevious}
                  onAction={ask}
                  onRetry={requests.retry}
                  onClearFilters={requests.resetFilters}
                  leaveTypes={
                    requests.data?.leaveTypes.length
                      ? requests.data.leaveTypes
                      : (mine.data?.leaveTypes ?? [])
                  }
                  onNotice={canReview ? setNotice : undefined}
                />
              </HighlightQuery>
              {requests.data && requests.data.total > 0 && (
                <PaginationFooter
                  page={requests.data.page}
                  pageSize={filters.pageSize}
                  total={requests.data.total}
                  totalPages={requests.data.totalPages}
                  onPageChange={(page) => requests.setFilters({ page })}
                  onPageSizeChange={(pageSize) => requests.setFilters({ pageSize })}
                />
              )}
            </section>
          </>
        )}
      </div>

      {applying && (
        <LeaveApplyDialog
          leaveTypes={mine.data?.leaveTypes ?? []}
          onClose={() => setApplying(false)}
          onDone={(message) => {
            setApplying(false)
            setNotice(message)
          }}
        />
      )}
      {assigning && (
        <LeaveAssignDialog
          leaveTypes={
            requests.data?.leaveTypes.length
              ? requests.data.leaveTypes
              : (mine.data?.leaveTypes ?? [])
          }
          onClose={() => setAssigning(false)}
          onDone={(message) => {
            setAssigning(false)
            setNotice(message)
          }}
        />
      )}
      {acting && (
        <LeaveActionDialog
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
