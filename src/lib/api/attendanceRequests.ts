import { firstPersonName } from '../personName.ts'
import { ApiError } from './ApiError.ts'

/**
 * HRMS → Attendance → **Request hours** (manual time requests):
 * `POST /hr/attendance/requests/preview`, `POST /hr/attendance/requests`,
 * `GET /hr/attendance/requests/me`, `GET /hr/attendance/requests` and
 * `POST /hr/attendance/requests/{id}/approve | reject | cancel`.
 *
 * Every answer is read leniently (a request sits at the top of an answer or under `request`, a number
 * may be text, a person a name or an object), because the exact fields aren't in the API's short
 * description. Nothing about a status, a total or a button is worked out in the app — the words,
 * the totals and `can_decide` / `can_cancel` are the backend's. A differently spelt field is one line
 * to fix here.
 */

type Raw = Record<string, unknown>
const isRaw = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const text = (value: unknown): string =>
  typeof value === 'string'
    ? value.trim()
    : typeof value === 'number'
      ? String(value)
      : ''

function num(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  const cleaned = value.replace(/[^0-9.-]/g, '')
  if (!/\d/.test(cleaned)) return null
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : null
}

function flag(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string')
    return ['true', 'yes', '1'].includes(value.trim().toLowerCase())
  return value === 1
}

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

export interface AttendanceRequest {
  id: string
  employeeName: string
  employeeCode: string
  workDate: string
  startTime: string
  endTime: string
  /** The backend's total in words ("8h 30m"), else null. */
  total: string
  totalMinutes: number | null
  reason: string
  status: string
  statusLabel: string
  /** The reason HR gave when rejecting, or the note they left. */
  decisionNote: string
  decidedBy: string
  decidedAt: string
  /** Who sent it (an HR user entering hours for someone). */
  requestedBy: string
  createdAt: string
  canDecide: boolean
  canCancel: boolean
}

export interface AttendanceRequestCounts {
  all: number | null
  pending: number | null
  approved: number | null
  rejected: number | null
  cancelled: number | null
}

export interface AttendanceRequestList {
  items: AttendanceRequest[]
  counts: AttendanceRequestCounts
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface AttendanceRequestListParams {
  status?: string
  search?: string
  employee?: string
  date_from?: string
  date_to?: string
  page?: number
  page_size?: number
}

/** The form's body (`POST /hr/attendance/requests` and `.../preview`; the preview has no reason). */
export interface AttendanceRequestBody {
  work_date: string
  /** Left out for a forgotten check out (only the end is asked). */
  start_time?: string
  end_time: string
  reason?: string
  /** HR entering hours for someone: the employee's code (approved at once). */
  employee?: string
}

export interface AttendanceRequestPreview {
  message: string
  total: string
  totalMinutes: number | null
  /** `false` only when the backend says the request can't be sent. */
  valid: boolean
}

/** One request. A row with no id is dropped. */
export function readAttendanceRequest(raw: unknown): AttendanceRequest | null {
  if (!isRaw(raw)) return null
  const id = text(raw.id ?? raw.request_id)
  if (!id) return null
  const employee = isRaw(raw.employee) ? raw.employee : null
  return {
    id,
    employeeName: firstPersonName(
      raw.employee_name,
      raw.employee,
      raw.user_name,
      raw.user,
    ),
    employeeCode:
      text(raw.employee_code) ||
      (employee ? text(employee.employee_code ?? employee.code) : ''),
    workDate: text(raw.work_date ?? raw.date),
    startTime: text(raw.start_time ?? raw.start),
    endTime: text(raw.end_time ?? raw.end),
    total: text(raw.total ?? raw.total_label ?? raw.worked ?? raw.duration),
    totalMinutes: num(raw.total_minutes ?? raw.minutes ?? raw.worked_minutes),
    reason: text(raw.reason),
    status: text(raw.status).toLowerCase(),
    statusLabel: text(raw.status_label),
    decisionNote: text(
      raw.decision_reason ??
        raw.reject_reason ??
        raw.rejection_reason ??
        raw.decision_note ??
        raw.note,
    ),
    decidedBy: firstPersonName(
      raw.decided_by_name,
      raw.decided_by,
      raw.approved_by,
      raw.reviewed_by,
    ),
    decidedAt: text(raw.decided_at ?? raw.approved_at ?? raw.reviewed_at),
    requestedBy: firstPersonName(raw.requested_by_name, raw.requested_by, raw.created_by),
    createdAt: text(raw.created_at ?? raw.requested_at ?? raw.submitted_at),
    canDecide: flag(raw.can_decide),
    canCancel: flag(raw.can_cancel),
  }
}

const readItems = (value: unknown): AttendanceRequest[] =>
  list(value).flatMap((raw) => {
    const item = readAttendanceRequest(raw)
    return item ? [item] : []
  })

/** `GET /hr/attendance/requests` (everyone's) and `/me` (the signed-in person's own). */
export function readAttendanceRequestList(data: unknown): AttendanceRequestList {
  if (!isRaw(data) || !Array.isArray(data.items)) {
    throw new ApiError('The requests answer was not in the expected form.')
  }
  const counts = isRaw(data.counts) ? data.counts : {}
  const paging = isRaw(data.pagination) ? data.pagination : data
  const items = readItems(data.items)
  const pageSize = num(paging.page_size) ?? (items.length || 20)
  const total = num(paging.total) ?? num(counts.all) ?? items.length
  return {
    items,
    counts: {
      all: num(counts.all),
      pending: num(counts.pending),
      approved: num(counts.approved),
      rejected: num(counts.rejected),
      cancelled: num(counts.cancelled),
    },
    page: num(paging.page) ?? 1,
    pageSize,
    total,
    totalPages: num(paging.total_pages) ?? Math.max(1, Math.ceil(total / pageSize)),
  }
}

/** What a write answers with: the request and the backend's message. */
export function readAttendanceRequestWrite(data: unknown): {
  request: AttendanceRequest | null
  message: string
} {
  const root = isRaw(data) ? data : {}
  return {
    request: readAttendanceRequest(root.request ?? root.result),
    message: text(root.message),
  }
}

/** `POST /hr/attendance/requests/preview`: the total and the backend's message. */
export function readAttendanceRequestPreview(data: unknown): AttendanceRequestPreview {
  const root = isRaw(data) ? data : null
  if (!root) throw new ApiError('The preview was not in the expected form.')
  const inner = isRaw(root.preview) ? root.preview : root
  const valid = [inner.valid, inner.ok, inner.fits, inner.can_submit].find(
    (value) => value !== undefined && value !== null,
  )
  return {
    message: text(inner.message ?? root.message),
    total: text(inner.total ?? inner.total_label ?? inner.worked ?? inner.duration),
    totalMinutes: num(inner.total_minutes ?? inner.minutes),
    valid: valid === undefined ? true : flag(valid),
  }
}

/**
 * The manual-hours request the monthly grid or a day carries (the cell's `request`), when there is
 * one — for the hover. The field name is the backend's; a few likely spellings are tried.
 */
export function readCellRequest(cell: unknown): AttendanceRequest | null {
  if (!isRaw(cell)) return null
  const raw =
    cell.request ?? cell.manual_request ?? cell.time_request ?? cell.hours_request
  const one = Array.isArray(raw) ? raw[0] : raw
  return readAttendanceRequest(one)
}
