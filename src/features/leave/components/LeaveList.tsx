import { useState, type ReactNode } from 'react'
import { Badge, type BadgeTone } from '../../../components/ui/Badge.tsx'
import {
  AlertTriangleIcon,
  CheckIcon,
  EyeIcon,
  PencilIcon,
  SearchIcon,
  XCircleIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import {
  ROW_ACTION,
  ROW_ACTION_DANGER,
  ROW_ACTION_ICON,
  ROW_ACTIONS,
} from '../../../components/ui/rowActions.ts'
import type { LeaveItem, LeaveType } from '../../../lib/api/leave.ts'
import { formatDate, formatDateTime, formatDateTimeAmPm } from '../../../lib/format.ts'

import type { LeaveAction } from '../hooks/useLeaveWrites.ts'
import {
  appliedText,
  dayText,
  returnDayText,
  leaveTypeName,
  partOfDayText,
} from '../utils/format.ts'
import { LeaveDetailsDialog } from './LeaveDetailsDialog.tsx'
import { LeaveEditDialog } from './LeaveEditDialog.tsx'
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
  /** The leave types for the edit window (HR / administrators). */
  leaveTypes?: LeaveType[]
  /** Told the backend's message after a correction was saved. */
  onNotice?: (message: string) => void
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
    </span>
  )
}

/** The status and part-of-day pills: one size, so the columns line up. */
const PILL_SIZE = 'h-6 w-36 justify-center'

/** A colour for each part of the day, none of them the status pill's green. */
function partOfDayTone(item: LeaveItem): BadgeTone {
  const part = partOfDayText(item)
  if (part === 'Morning') return 'warning'
  if (part === 'Afternoon') return 'violet'
  return 'info'
}

/** The outline of an action button on the All employees tab (over the shared borderless look). */
const OUTLINE = 'border! border-solid!'

/**
 * The Action cell: **View** (opens the details window) always, then — only when the backend allows
 * it — **Cancel** for an employee's own request, or **Approve** and **Reject** for HR / administrators
 * (`decideOnly`). Every change still asks first.
 */
function ActionCell({
  item,
  decideOnly,
  onView,
  onEdit,
  onAction,
}: {
  item: LeaveItem
  decideOnly: boolean
  onView: (item: LeaveItem) => void
  /** HR / administrators: opens the edit window. */
  onEdit?: (item: LeaveItem) => void
  onAction: (item: LeaveItem, action: LeaveAction) => void
}) {
  const who = item.employeeName || 'employee'
  const canCancel = item.canCancel && !decideOnly
  const outline = (tone: string) => (decideOnly ? `${OUTLINE} ${tone}` : '')
  return (
    <span className={ROW_ACTIONS}>
      <button
        type="button"
        aria-label={`View leave of ${who}`}
        title="View"
        onClick={() => onView(item)}
        className={`${ROW_ACTION} ${outline('border-border-strong')}`}
      >
        <EyeIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
      </button>
      {decideOnly && onEdit && (
        <button
          type="button"
          aria-label={`Edit leave of ${who}`}
          title="Edit"
          onClick={() => onEdit(item)}
          className={`${ROW_ACTION} ${outline('border-border-strong')}`}
        >
          <PencilIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
        </button>
      )}
      {decideOnly && item.canDecide && (
        <>
          <button
            type="button"
            aria-label={`Approve leave of ${who}`}
            title="Approve"
            onClick={() => onAction(item, 'approve')}
            className={`${ROW_ACTION} ${outline('border-accent/40')}`}
          >
            <CheckIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
          </button>
          <button
            type="button"
            aria-label={`Reject leave of ${who}`}
            title="Reject"
            onClick={() => onAction(item, 'reject')}
            className={`${ROW_ACTION_DANGER} ${outline('border-danger/40')}`}
          >
            <XIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
          </button>
        </>
      )}
      {canCancel && (
        <button
          type="button"
          aria-label={`Cancel leave of ${who}`}
          title="Cancel leave"
          onClick={() => onAction(item, 'cancel')}
          className={ROW_ACTION_DANGER}
        >
          <XCircleIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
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
  leaveTypes = [],
  onNotice,
}: LeaveListProps) {
  const requests = mode === 'requests'
  const columns = requests ? 8 : 7
  const [viewing, setViewing] = useState<LeaveItem | null>(null)
  const [editing, setEditing] = useState<LeaveItem | null>(null)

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
    <>
      <div
        aria-busy={isPending || isStale}
        className="relative max-h-[min(68svh,760px)] overflow-auto lg:max-h-none lg:min-h-0 lg:flex-1"
      >
        <table
          className={`w-full ${requests ? 'min-w-[1180px]' : 'min-w-[1000px]'} border-collapse text-[0.85rem] transition-opacity duration-150 ${
            isStale ? 'opacity-60' : ''
          }`}
        >
          <thead>
            <tr>
              {requests && <th className={`${TH_BASE} text-left`}>Employee</th>}
              <th className={requests ? TH : `${TH_BASE} text-left`}>Leave Type</th>
              <th className={TH}>Start Date</th>
              <th className={TH}>To (Return to Work)</th>
              <th className={TH}>Part of the Day</th>
              <th className={TH}>Applied At</th>
              <th className={TH}>Status</th>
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
                    <td className={TD}>{dayText(item.startDate)}</td>
                    <td className={TD}>{returnDayText(item)}</td>
                    <td className={TD}>
                      <Badge tone={partOfDayTone(item)} className={PILL_SIZE}>
                        {partOfDayText(item)}
                      </Badge>
                    </td>
                    <td
                      className={TD}
                      title={appliedText(item.createdAt, formatDateTime)}
                    >
                      {appliedText(item.createdAt, formatDate)}
                      {item.createdAt.includes('T') &&
                        appliedText(item.createdAt, formatDate) !== '—' && (
                          <span className="text-text-muted block text-[0.75rem]">
                            {appliedText(item.createdAt, formatTime)}
                          </span>
                        )}
                    </td>
                    <td className={TD}>
                      <LeaveStatusBadge item={item} className={PILL_SIZE} />
                    </td>
                    <td className={TD}>
                      <ActionCell
                        item={item}
                        decideOnly={requests}
                        onView={setViewing}
                        onEdit={onNotice ? setEditing : undefined}
                        onAction={onAction}
                      />
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {viewing && (
        <LeaveDetailsDialog
          item={viewing}
          decideOnly={requests}
          onClose={() => setViewing(null)}
          onAction={onAction}
          onEdit={requests && onNotice ? setEditing : undefined}
        />
      )}
      {editing && (
        <LeaveEditDialog
          item={editing}
          leaveTypes={leaveTypes}
          onClose={() => setEditing(null)}
          onDone={(message) => {
            setEditing(null)
            onNotice?.(message)
          }}
        />
      )}
    </>
  )
}
