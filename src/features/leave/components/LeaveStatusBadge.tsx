import { Badge } from '../../../components/ui/Badge.tsx'
import type { LeaveItem } from '../../../lib/api/leave.ts'
import { statusText, statusTone } from '../utils/format.ts'

/** The request's status as a pill, in the backend's own words ("Waiting for approval"). */
export function LeaveStatusBadge({
  item,
  className = '',
}: {
  item: LeaveItem
  /** Extra classes — a fixed size so it lines up with the buttons beside it. */
  className?: string
}) {
  return (
    <Badge tone={statusTone(item.status)} className={className}>
      {statusText(item)}
    </Badge>
  )
}
