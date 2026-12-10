import type { ReactNode } from 'react'
import {
  AlertTriangleIcon,
  CheckIcon,
  SearchIcon,
  XCircleIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import type { LeaveItem } from '../../../lib/api/leave.ts'
import { formatDate, formatDateTime, formatDateTimeAmPm } from '../../../lib/format.ts'

import type { LeaveAction } from '../hooks/useLeaveWrites.ts'
import { appliedText, daysText, datesText, leaveTypeName } from '../utils/format.ts'
import { LeaveStatusBadge } from './LeaveStatusBadge.tsx'

/** The time of day on the store's clock, 12-hour with AM / PM ("06:20 AM"). */
const formatTime = (iso: string) => formatDateTimeAmPm(iso).split(', ').pop() ?? ''

const TH_BASE =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-3 text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase backdrop-blur'
const TH = `${TH_BASE} text-center`
const TD_BASE = 'px-3 py-2.5 align-middle whitespace-nowrap'
const TD = `${TD_BASE} text-center`
const SKELETON_ROWS = 8
const MESSAGE_BUTTON =
  'border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors'

interface LeaveListProps {
  /** `mine`: the employee's own page (Cancel only). `requests`: HR / admin (Approve, Reject, Cancel). */
  mode: 'mine' | 'requests'
  items: LeaveItem[]
  isPending: boolean
  error: string | null
  hasFilters: boolean
  /** Rows belong to the previous query while the new one loads. */
  isStale: boolean
  onAction: (item: LeaveItem, action: LeaveAction) => void
  onRetry: () => void
  onClearFilters?: () => void
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-14 text-center text-[0.9rem]">
      {children}
    </div>
  )
}

function TypeCell({ item }: { item: LeaveItem }) {
  return (
    <span className="inline-flex items-center gap-2 font-medium">
      {item.color && (
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: item.color }}
        />
      )}
      {leaveTypeName(item)}
      {item.halfDay && (
        <span className="text-text-muted text-[0.75rem] uppercase">{item.halfDay}</span>
      )}
    </span>
  )
}

const TEXT_BUTTON =
  'inline-flex h-6 cursor-pointer items-center justify-center gap-1 rounded-md border px-2 text-[0.64rem] font-semibold transition-colors'
/** The status pill and the Cancel leave button share one size, so they line up in every row. */
const SAME_SIZE = 'h-6 w-36 justify-center'
/** Approve and Reject are the same size as each other. */
const PAIR_SIZE = 'w-[4.5rem]'

/**
 * The Action cell — it replaces a separate Status column. HR / administrators (`decideOnly`) get
 * **Approve** and **Reject** buttons while the backend allows a decision (`can_decide`); once decided
 * (or when they may not decide) the cell shows the result as a pill. An employee sees the status as a
 * pill ("Waiting for approval", "Approved", "Rejected") and, while the backend allows it
 * (`can_cancel`), a **Cancel leave** button beside it.
 */
function ActionCell({
  item,
  decideOnly,
  onAction,
}: {
  item: LeaveItem
  decideOnly: boolean
  onAction: (item: LeaveItem, action: LeaveAction) => void
}) {
  const who = item.employeeName || 'employee'
  if (decideOnly && item.canDecide) {
    return (
      <span className="inline-flex items-center gap-2">
        <button
          type="button"
          aria-label={`Approve leave of ${who}`}
          onClick={() => onAction(item, 'approve')}
          className={`${TEXT_BUTTON} ${PAIR_SIZE} border-accent bg-accent-tint text-accent hover:bg-accent hover:text-accent-contrast`}
        >
          <CheckIcon width={11} height={11} />
          Approve
        </button>
        <button
          type="button"
          aria-label={`Reject leave of ${who}`}
          onClick={() => onAction(item, 'reject')}
          className={`${TEXT_BUTTON} ${PAIR_SIZE} border-danger text-danger hover:bg-danger-bg`}
        >
          <XIcon width={11} height={11} />
          Reject
        </button>
      </span>
    )
  }
  const canCancel = item.canCancel && !decideOnly
  return (
    <span className="inline-flex items-center gap-2">
      <LeaveStatusBadge item={item} className={SAME_SIZE} />
      {canCancel && (
        <button
          type="button"
          aria-label={`Cancel leave ${datesText(item)}`}
          onClick={() => onAction(item, 'cancel')}
          className={`${TEXT_BUTTON} ${SAME_SIZE} border-danger text-danger hover:bg-danger-bg`}
        >
          <XCircleIcon width={11} height={11} />
          Cancel leave
        </button>
      )}
    </span>
  )
}

/**
 * The leave table in the Orders look: a sticky sage header, rows that line up, a skeleton while the
 * first answer loads, and error / empty states. The employee's page shows their own requests;
 * the HR page also shows who asked and the Approve / Reject buttons.
 */
export function LeaveList({
  mode,
  items,
  isPending,
  error,
  hasFilters,
  isStale,
  onAction,
  onRetry,
  onClearFilters,
}: LeaveListProps) {
  const requests = mode === 'requests'
  const columns = requests ? 7 : 6

  if (error) {
    return (
      <Message>
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="text-text font-semibold">Couldn&apos;t load leave</p>
          <p>{error}</p>
        </div>
        <button type="button" className={MESSAGE_BUTTON} onClick={onRetry}>
          Try again
        </button>
      </Message>
    )
  }

  if (!isPending && items.length === 0) {
    return (
      <Message>
        <SearchIcon width={28} height={28} />
        <div>
          <p className="text-text font-semibold">No leave requests found</p>
          <p>
            {hasFilters
              ? 'Nothing matches the current search and filters.'
              : requests
                ? 'There are no requests here yet.'
                : 'You have not applied for leave this year.'}
          </p>
        </div>
        {hasFilters && onClearFilters && (
          <button type="button" className={MESSAGE_BUTTON} onClick={onClearFilters}>
            Clear all filters
          </button>
        )}
      </Message>
    )
  }

  return (
    <div
      aria-busy={isPending || isStale}
      className="relative max-h-[min(68svh,760px)] overflow-auto lg:max-h-none lg:min-h-0 lg:flex-1"
    >
      <table
        className={`w-full ${requests ? 'min-w-[1040px]' : 'min-w-[900px]'} border-collapse text-[0.85rem] transition-opacity duration-150 ${
          isStale ? 'opacity-60' : ''
        }`}
      >
        <thead>
          <tr>
            {requests && <th className={`${TH_BASE} text-left`}>Employee</th>}
            <th className={requests ? TH : `${TH_BASE} text-left`}>Leave Type</th>
            <th className={TH}>Dates</th>
            <th className={TH}>Days</th>
            <th className={`${TH_BASE} text-left`}>Reason</th>
            <th className={TH}>Applied At</th>
            <th className={TH}>Action</th>
          </tr>
        </thead>
        <tbody>
          {isPending && (
            <tr className="sr-only">
              <td role="status">Loading leave…</td>
            </tr>
          )}
          {isPending
            ? Array.from({ length: SKELETON_ROWS }, (_, row) => (
                <tr key={row} aria-hidden="true" className="border-border border-b">
                  {Array.from({ length: columns }, (_, cell) => (
                    <td key={cell} className={TD}>
                      <div className="bg-border/70 mx-auto h-4 w-full max-w-24 animate-pulse rounded" />
                    </td>
                  ))}
                </tr>
              ))
            : items.map((item) => (
                <tr
                  key={item.id}
                  className="border-border even:bg-surface hover:bg-accent-tint/60 border-b transition-colors"
                >
                  {requests && (
                    <td className={`${TD_BASE} text-left`}>
                      <span className="flex flex-col">
                        <span
                          className="max-w-52 truncate font-semibold"
                          title={item.employeeName}
                        >
                          {item.employeeName || '—'}
                        </span>
                        {item.employeeCode && (
                          <span className="text-text-muted text-[0.78rem]">
                            {item.employeeCode}
                          </span>
                        )}
                      </span>
                    </td>
                  )}
                  <td className={requests ? TD : `${TD_BASE} text-left`}>
                    <TypeCell item={item} />
                  </td>
                  <td className={TD}>{datesText(item)}</td>
                  <td className={`${TD} tabular-nums`}>{daysText(item.days)}</td>
                  <td className={`${TD_BASE} text-left`}>
                    <span
                      className="block max-w-64 truncate"
                      title={[
                        item.reason,
                        item.decisionNote && `Note: ${item.decisionNote}`,
                      ]
                        .filter(Boolean)
                        .join('\n')}
                    >
                      {item.reason || <span className="text-text-muted">—</span>}
                    </span>
                    {item.decisionNote && (
                      <span className="text-text-muted block max-w-64 truncate text-[0.75rem]">
                        Note: {item.decisionNote}
                      </span>
                    )}
                  </td>
                  <td className={TD} title={appliedText(item.createdAt, formatDateTime)}>
                    {appliedText(item.createdAt, formatDate)}
                    {item.createdAt.includes('T') &&
                      appliedText(item.createdAt, formatDate) !== '—' && (
                        <span className="text-text-muted block text-[0.75rem]">
                          {appliedText(item.createdAt, formatTime)}
                        </span>
                      )}
                  </td>
                  <td className={TD}>
                    <ActionCell item={item} decideOnly={requests} onAction={onAction} />
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}
