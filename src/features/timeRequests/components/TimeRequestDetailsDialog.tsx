import { Badge } from '../../../components/ui/Badge.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { ClockIcon } from '../../../components/ui/icons.tsx'
import type { AttendanceRequest } from '../../../lib/api/attendanceRequests.ts'
import { dayText, rangeText, stampText, statusText, statusTone } from '../utils/format.ts'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-border grid grid-cols-[9rem_1fr] gap-3 border-b py-2 text-[0.85rem] last:border-b-0">
      <dt className="text-text-muted">{label}</dt>
      <dd className="text-text m-0 break-words whitespace-pre-wrap">{children}</dd>
    </div>
  )
}

/** Every detail of one request, read-only (the backend's words and times). */
export function TimeRequestDetailsDialog({
  item,
  onClose,
}: {
  item: AttendanceRequest
  onClose: () => void
}) {
  const decided = item.decidedBy || item.decidedAt
  return (
    <Dialog
      title="Request details"
      role="dialog"
      wide
      banded
      closeButton
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <ClockIcon width={18} height={18} />
        </span>
      }
      subtitle={item.employeeName || undefined}
      onClose={onClose}
      footer={
        <button
          type="button"
          data-autofocus
          onClick={onClose}
          className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors"
        >
          Close
        </button>
      }
    >
      <dl className="m-0">
        <Row label="Employee">
          {item.employeeName || '—'}
          {item.employeeCode ? ` · ${item.employeeCode}` : ''}
        </Row>
        <Row label="Day">{dayText(item.workDate)}</Row>
        <Row label="Hours">{rangeText(item)}</Row>
        <Row label="Total">{item.total || '—'}</Row>
        <Row label="Status">
          <Badge tone={statusTone(item.status)}>{statusText(item)}</Badge>
        </Row>
        <Row label="Reason">{item.reason || '—'}</Row>
        <Row label="Requested">
          {stampText(item.createdAt)}
          {item.requestedBy ? ` · by ${item.requestedBy}` : ''}
        </Row>
        {decided && (
          <Row label="Decided">
            {[item.decidedBy, item.decidedAt ? stampText(item.decidedAt) : '']
              .filter(Boolean)
              .join(' · ')}
          </Row>
        )}
        {item.decisionNote && <Row label="Decision note">{item.decisionNote}</Row>}
      </dl>
    </Dialog>
  )
}
