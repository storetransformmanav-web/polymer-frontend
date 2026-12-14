import type { BadgeTone } from '../../../components/ui/badgeTones.ts'
import type { AttendanceItem } from '../../../lib/api/endpoints.ts'
import { humanize, statusTone } from './format.ts'
import { cellKind } from './month.ts'

const leaveCode = (leave: unknown): string => {
  const code = (leave as { code?: unknown } | null | undefined)?.code
  return typeof code === 'string' ? code.trim() : ''
}

/**
 * The status badge of one day on a member's page, in the monthly grid's colours: blue while they
 * are working now, purple for a day of leave — also one they worked on with nothing expected —
 * and otherwise the backend's status as it is.
 */
export function dayStatus(item: AttendanceItem): { tone: BadgeTone; label: string } {
  const label = item.status_label || humanize(item.status)
  const live = item.status === 'working' || item.state === 'working'
  if (live && item.status !== 'incomplete') return { tone: 'info', label }
  const kind = cellKind({
    date: item.work_date,
    status: item.status,
    day_type: item.day_type,
    state: item.state,
    tags: item.tags,
    leave: item.leave,
    worked_minutes: item.worked_minutes,
    expected_minutes: item.expected_minutes,
  })
  if (kind !== 'leave') return { tone: statusTone(item.status), label }
  if (!((item.worked_minutes ?? 0) > 0)) return { tone: 'violet', label }
  const code = leaveCode(item.leave)
  return { tone: 'violet', label: code ? `On leave · ${code}` : 'On leave' }
}
