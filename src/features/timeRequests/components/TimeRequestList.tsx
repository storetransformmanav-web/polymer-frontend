import { useState, type ReactNode } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
import {
  AlertTriangleIcon,
  CheckIcon,
  EyeIcon,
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
import type { AttendanceRequest } from '../../../lib/api/attendanceRequests.ts'
import type { TimeRequestAction } from '../hooks/useTimeRequests.ts'
import { dayText, rangeText, stampText, statusText, statusTone } from '../utils/format.ts'
import { TimeRequestDetailsDialog } from './TimeRequestDetailsDialog.tsx'

const TH =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-3 text-center text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase backdrop-blur'
const TD = 'px-3 py-2.5 text-center align-middle whitespace-nowrap'
const SKELETON_ROWS = 8
const MESSAGE_BUTTON =
  'border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors'
const PILL = 'h-6 w-48 justify-center whitespace-nowrap'

interface Props {
  /** `mine`: no Employee column, Cancel only. `all`: HR — Approve and Reject on each waiting request. */
  mode: 'mine' | 'all'
  items: AttendanceRequest[]
  isPending: boolean
  error: string | null
  hasFilters: boolean
  isStale: boolean
  onAction: (item: AttendanceRequest, action: TimeRequestAction) => void
  onRetry: () => void
  onClearFilters: () => void
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-14 text-center text-[0.9rem]">
      {children}
    </div>
  )
}

function Actions({
  item,
  mode,
  onView,
  onAction,
}: {
  item: AttendanceRequest
  mode: 'mine' | 'all'
  onView: (item: AttendanceRequest) => void
  onAction: (item: AttendanceRequest, action: TimeRequestAction) => void
}) {
  const who = item.employeeName || 'employee'
  return (
    <span className={ROW_ACTIONS}>
      <button
        type="button"
        aria-label={`View hours request of ${who}`}
        title="View"
        onClick={() => onView(item)}
        className={ROW_ACTION}
      >
        <EyeIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
      </button>
      {mode === 'all' && item.canDecide && (
        <>
          <button
            type="button"
            aria-label={`Approve hours request of ${who}`}
            title="Approve"
            onClick={() => onAction(item, 'approve')}
            className={ROW_ACTION}
          >
            <CheckIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
          </button>
          <button
            type="button"
            aria-label={`Reject hours request of ${who}`}
            title="Reject"
            onClick={() => onAction(item, 'reject')}
            className={ROW_ACTION_DANGER}
          >
            <XIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
          </button>
        </>
      )}
      {item.canCancel && (
        <button
          type="button"
          aria-label={`Cancel hours request of ${who}`}
          title="Cancel"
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
 * The requests as a table (its own scrolling box, sticky header) with the loading skeleton, error
 * and empty states. HR's list has an Employee column and ✓ / ✕ on each waiting request (the
 * backend's `can_decide`); anyone's own list has Cancel (`can_cancel`). The eye opens every detail.
 */
export function TimeRequestList({
  mode,
  items,
  isPending,
  error,
  hasFilters,
  isStale,
  onAction,
  onRetry,
  onClearFilters,
}: Props) {
  const [viewing, setViewing] = useState<AttendanceRequest | null>(null)

  if (error) {
    return (
      <Message>
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="text-text font-semibold">Couldn&apos;t load the requests</p>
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
          <p className="text-text font-semibold">No requests found</p>
          <p>
            {hasFilters
              ? 'Nothing matches the current search and filters.'
              : mode === 'mine'
                ? 'You have not requested any hours yet.'
                : 'Nobody has requested hours yet.'}
          </p>
        </div>
        {hasFilters && (
          <button type="button" className={MESSAGE_BUTTON} onClick={onClearFilters}>
            Clear all filters
          </button>
        )}
      </Message>
    )
  }

  const columns = mode === 'all' ? 9 : 8
  return (
    <>
      <div
        aria-busy={isPending || isStale}
        className="relative max-h-[min(68svh,760px)] overflow-auto lg:max-h-none lg:min-h-0 lg:flex-1"
      >
        <table
          className={`w-full min-w-[56rem] border-collapse text-[0.85rem] transition-opacity duration-150 ${isStale ? 'opacity-60' : ''}`}
        >
          <thead>
            <tr>
              {mode === 'all' && <th className={TH}>Employee</th>}
              <th className={TH}>Day</th>
              <th className={TH}>Hours</th>
              <th className={TH}>Total</th>
              <th className={TH}>Reason</th>
              <th className={TH}>Requested</th>
              <th className={TH}>Status</th>
              <th className={TH}>Decided by</th>
              <th className={TH}>Action</th>
            </tr>
          </thead>
          <tbody>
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
                    className="border-border hover:bg-accent-tint/60 border-b transition-colors"
                  >
                    {mode === 'all' && (
                      <td className={TD}>
                        <span className="text-text block font-medium">
                          {item.employeeName || '—'}
                        </span>
                        {item.employeeCode && (
                          <span className="text-text-muted block text-[0.74rem]">
                            {item.employeeCode}
                          </span>
                        )}
                      </td>
                    )}
                    <td className={TD}>{dayText(item.workDate)}</td>
                    <td className={TD}>{rangeText(item)}</td>
                    <td className={TD}>{item.total || '—'}</td>
                    <td className={`${TD} max-w-56 truncate`} title={item.reason}>
                      {item.reason || '—'}
                    </td>
                    <td className={TD}>{stampText(item.createdAt)}</td>
                    <td className={TD}>
                      <Badge tone={statusTone(item.status)} className={PILL}>
                        {statusText(item)}
                      </Badge>
                    </td>
                    <td className={TD}>{item.decidedBy || '—'}</td>
                    <td className={TD}>
                      <Actions
                        item={item}
                        mode={mode}
                        onView={setViewing}
                        onAction={onAction}
                      />
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {viewing && (
        <TimeRequestDetailsDialog item={viewing} onClose={() => setViewing(null)} />
      )}
    </>
  )
}
