import type { ReactNode } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import {
  CalendarCheckIcon,
  CalendarIcon,
  CheckCircleIcon,
  CheckIcon,
  ClipboardCheckIcon,
  ClockIcon,
  FileTextIcon,
  LayersIcon,
  PencilIcon,
  UserCogIcon,
  UsersIcon,
  XCircleIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import type { LeaveItem } from '../../../lib/api/leave.ts'
import { formatDateTime } from '../../../lib/format.ts'
import { useLeaveDetail, type LeaveAction } from '../hooks/useLeaveWrites.ts'
import {
  appliedText,
  dayText,
  daysText,
  returnDayText,
  leaveTypeName,
  partOfDayText,
} from '../utils/format.ts'
import { LeaveStatusBadge } from './LeaveStatusBadge.tsx'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors'

function Row({
  label,
  icon,
  children,
}: {
  label: string
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <div className="border-border grid grid-cols-[10.5rem_minmax(0,1fr)] items-center gap-4 border-b last:border-b-0">
      <dt className="bg-accent-tint/50 text-text-muted flex items-center gap-2.5 self-stretch px-3 py-2.5 text-[0.82rem]">
        <span className="text-text-muted shrink-0">{icon}</span>
        {label}
      </dt>
      <dd className="text-text m-0 py-2.5 text-[0.9rem] font-medium break-words whitespace-pre-wrap">
        {children}
      </dd>
    </div>
  )
}

const ICON = { width: 16, height: 16 } as const

interface LeaveDetailsDialogProps {
  item: LeaveItem
  /** HR / administrators looking at everyone's leave: Approve and Reject, never Cancel. */
  decideOnly: boolean
  onClose: () => void
  /** The dialog closes first; the page then opens the usual "Are you sure?" question. */
  onAction: (item: LeaveItem, action: LeaveAction) => void
  /** HR / administrators correct the request: the page opens the edit window. */
  onEdit?: (item: LeaveItem) => void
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
  onEdit,
}: LeaveDetailsDialogProps) {
  // The row on screen shows at once; the full record (and its timeline) replaces it when it arrives.
  const loaded = useLeaveDetail(item.id)
  const shown = loaded.detail
    ? {
        ...item,
        ...loaded.detail.leave,
        employeeName: loaded.detail.leave.employeeName || item.employeeName,
        employeeCode: loaded.detail.leave.employeeCode || item.employeeCode,
        leaveName: loaded.detail.leave.leaveName || item.leaveName,
        reason: loaded.detail.leave.reason || item.reason,
        createdAt: loaded.detail.leave.createdAt || item.createdAt,
        canCancel: item.canCancel,
        canDecide: item.canDecide,
      }
    : item
  const timeline = loaded.detail?.timeline ?? []
  const canEdit = decideOnly && Boolean(onEdit) && loaded.detail?.canEdit !== false
  const canCancel = item.canCancel && !decideOnly
  const act = (action: LeaveAction) => {
    onClose()
    onAction(item, action)
  }
  const applied = appliedText(shown.createdAt, formatDateTime)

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
      heading={leaveTypeName(shown)}
      subtitle={shown.employeeName || undefined}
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
          {canEdit && onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onEdit(shown)
              }}
              className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
            >
              <PencilIcon width={14} height={14} />
              Edit
            </button>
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
        {shown.employeeName && (
          <Row label="Employee" icon={<UsersIcon {...ICON} />}>
            {shown.employeeName}
            {shown.employeeCode && (
              <span className="text-text-muted"> · {shown.employeeCode}</span>
            )}
          </Row>
        )}
        <Row label="Leave type" icon={<LayersIcon {...ICON} />}>
          {leaveTypeName(shown)}
        </Row>
        <Row label="Start date" icon={<CalendarIcon {...ICON} />}>
          {dayText(shown.startDate)}
        </Row>
        <Row label="To (Return to work)" icon={<CalendarIcon {...ICON} />}>
          {returnDayText(shown)}
        </Row>
        <Row label="Part of the day" icon={<ClockIcon {...ICON} />}>
          {partOfDayText(shown)}
        </Row>
        <Row label="Days" icon={<CalendarIcon {...ICON} />}>
          {daysText(shown.days)}
        </Row>
        <Row label="Status" icon={<CheckCircleIcon {...ICON} className="text-accent" />}>
          <LeaveStatusBadge item={shown} />
        </Row>
        <Row label="Reason" icon={<FileTextIcon {...ICON} />}>
          {shown.reason || '—'}
        </Row>
        {shown.decisionNote && (
          <Row label="Decision note" icon={<FileTextIcon {...ICON} />}>
            {shown.decisionNote}
          </Row>
        )}
        {loaded.detail?.requestedBy && (
          <Row label="Asked by" icon={<UsersIcon {...ICON} />}>
            {loaded.detail.requestedBy}
          </Row>
        )}
        {loaded.detail?.decidedBy && (
          <Row label="Decided by" icon={<UserCogIcon {...ICON} />}>
            {loaded.detail.decidedBy}
          </Row>
        )}
        <Row label="Applied at" icon={<ClockIcon {...ICON} />}>
          {applied}
        </Row>
      </dl>
      <section
        aria-label="Timeline"
        className="border-border bg-accent-tint/30 mt-4 overflow-hidden rounded-xl border"
      >
        <h3 className="text-text m-0 flex items-center gap-2.5 px-3.5 py-2.5 text-[1rem] font-bold">
          <ClipboardCheckIcon width={18} height={18} className="text-accent" />
          Timeline
        </h3>
        <div className="bg-bg px-4 py-3">
          {loaded.isPending ? (
            <p role="status" className="text-text-muted m-0 text-[0.8rem]">
              Loading the timeline…
            </p>
          ) : timeline.length > 0 ? (
            <ol className="m-0 flex list-none flex-col p-0">
              {timeline.map((entry, index) => (
                <li
                  key={`${entry.when}-${index}`}
                  className="relative pb-3 pl-6 last:pb-0"
                >
                  <span
                    aria-hidden="true"
                    className="bg-accent absolute top-1.5 left-0 h-2.5 w-2.5 rounded-full"
                  />
                  {index < timeline.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="bg-accent-tint absolute top-4 bottom-0 left-[4px] w-0.5"
                    />
                  )}
                  <span className="text-text-muted block text-[0.8rem]">
                    {[
                      entry.when && !Number.isNaN(new Date(entry.when).getTime())
                        ? formatDateTime(entry.when)
                        : entry.when,
                      entry.who,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <span className="text-text block text-[0.95rem] font-medium break-words">
                    {entry.what}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-text-muted m-0 text-[0.8rem]">
              {loaded.error ?? 'Nothing has happened to this request yet.'}
            </p>
          )}
        </div>
      </section>
    </Dialog>
  )
}
