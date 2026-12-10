import type { ReactNode } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import {
  CalendarCheckIcon,
  CheckIcon,
  XCircleIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import type { LeaveItem } from '../../../lib/api/leave.ts'
import { formatDateTime } from '../../../lib/format.ts'
import type { LeaveAction } from '../hooks/useLeaveWrites.ts'
import {
  appliedText,
  dayText,
  daysText,
  endDayText,
  leaveTypeName,
  partOfDayText,
} from '../utils/format.ts'
import { LeaveStatusBadge } from './LeaveStatusBadge.tsx'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-border grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 border-b py-2 last:border-b-0">
      <dt className="text-text-muted text-[0.8rem]">{label}</dt>
      <dd className="text-text m-0 text-[0.86rem] font-medium break-words whitespace-pre-wrap">
        {children}
      </dd>
    </div>
  )
}

interface LeaveDetailsDialogProps {
  item: LeaveItem
  /** HR / administrators looking at everyone's leave: Approve and Reject, never Cancel. */
  decideOnly: boolean
  onClose: () => void
  /** The dialog closes first; the page then opens the usual "Are you sure?" question. */
  onAction: (item: LeaveItem, action: LeaveAction) => void
}

/**
 * Everything the backend knows about one leave request, in a window: who, what kind, the dates, the
 * part of the day, the days counted, the reason, the status, the decision note and when it was
 * applied. Approve / Reject (HR and administrators) or Cancel leave (the employee) are offered only
 * when the backend allows them, and still ask first.
 */
export function LeaveDetailsDialog({
  item,
  decideOnly,
  onClose,
  onAction,
}: LeaveDetailsDialogProps) {
  const canCancel = item.canCancel && !decideOnly
  const act = (action: LeaveAction) => {
    onClose()
    onAction(item, action)
  }
  const applied = appliedText(item.createdAt, formatDateTime)

  return (
    <Dialog
      title="Leave details"
      role="dialog"
      wide
      banded
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <CalendarCheckIcon width={18} height={18} />
        </span>
      }
      heading={leaveTypeName(item)}
      subtitle={item.employeeName || undefined}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
          >
            Close
          </button>
          {decideOnly && item.canDecide && (
            <>
              <button
                type="button"
                onClick={() => act('reject')}
                className={`${BUTTON} border-danger text-danger hover:bg-danger-bg`}
              >
                <XIcon width={14} height={14} />
                Reject
              </button>
              <button
                type="button"
                onClick={() => act('approve')}
                className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
              >
                <CheckIcon width={14} height={14} />
                Approve
              </button>
            </>
          )}
          {canCancel && (
            <button
              type="button"
              onClick={() => act('cancel')}
              className={`${BUTTON} border-danger text-danger hover:bg-danger-bg`}
            >
              <XCircleIcon width={14} height={14} />
              Cancel leave
            </button>
          )}
        </>
      }
    >
      <dl className="m-0 flex flex-col">
        {item.employeeName && (
          <Row label="Employee">
            {item.employeeName}
            {item.employeeCode && (
              <span className="text-text-muted"> · {item.employeeCode}</span>
            )}
          </Row>
        )}
        <Row label="Leave type">{leaveTypeName(item)}</Row>
        <Row label="Start date">{dayText(item.startDate)}</Row>
        <Row label="End date">{endDayText(item)}</Row>
        <Row label="Part of the day">{partOfDayText(item)}</Row>
        <Row label="Days">{daysText(item.days)}</Row>
        <Row label="Status">
          <LeaveStatusBadge item={item} />
        </Row>
        <Row label="Reason">{item.reason || '—'}</Row>
        {item.decisionNote && <Row label="Decision note">{item.decisionNote}</Row>}
        <Row label="Applied at">{applied}</Row>
      </dl>
    </Dialog>
  )
}
