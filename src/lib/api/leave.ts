import { ApiError } from './ApiError.ts'
import { firstPersonName } from '../personName.ts'

/**
 * HRMS → Leave: `GET /hr/leave/me`, `POST /hr/leave/preview`, `POST /hr/leave`,
 * `POST /hr/leave/{id}/cancel`, `GET /hr/leave` and `POST /hr/leave/{id}/approve | reject`.
 *
 * Every answer is read leniently: the data sits at the top of the answer (`/me`, the list) or under
 * one key (`leave`, `preview`), a number may arrive as text and a person as a name or an object. A
 * differently spelt field is one line to fix here; nothing about a leave type, a word or a figure is
 * written in the app — it is all the backend's.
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

/** A colour the backend sends is only used as a colour when it is a plain hex code. */
const color = (value: unknown): string => {
  const code = text(value)
  return /^#[0-9a-f]{3,8}$/i.test(code) ? code : ''
}

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

export type LeaveStatus =
  'pending' | 'approved' | 'rejected' | 'cancelled' | (string & {})

export interface LeaveType {
  code: string
  name: string
  color: string
  paid: boolean | null
  /** Read-only words, only on Annual Leave, when the leave answer carries them. */
  allowanceRule: string
}

export interface LeaveBalance {
  code: string
  name: string
  color: string
  daysPerYear: number | null
  taken: number | null
  pending: number | null
  /** `null` when the type has no yearly limit. */
  remaining: number | null
  /** The backend's own words: "12 of 20 days left". */
  label: string
  /** Holiday for the year before bank holidays are taken off (e.g. 28 or 22.4), not rounded. */
  entitlement: number | null
  /** Bank holidays that fall on the person's working days (e.g. 8). */
  bankHolidays: number | null
  /** Working days a week (e.g. 5). */
  daysPerWeek: number | null
  /** Plain words: "5.6 weeks × 5 working days a week = 28 days − 8 bank holidays = 20 days to book". */
  allowanceNote: string
}

export interface LeaveItem {
  id: string
  employeeName: string
  employeeCode: string
  leaveCode: string
  leaveName: string
  color: string
  startDate: string
  /** The LAST DAY OFF (not the "To" date). */
  endDate: string
  /** The "To" date: the day the person is back at work. */
  returnDate: string
  /** The backend's words: "Back on Fri 15 Jan 2027". */
  returnLabel: string
  datesLabel: string
  days: number | null
  halfDay: string
  status: LeaveStatus
  statusLabel: string
  reason: string
  decisionNote: string
  createdAt: string
  canCancel: boolean
  canDecide: boolean
}

export interface LeaveCounts {
  pending: number | null
  approved: number | null
  rejected: number | null
  cancelled: number | null
  all: number | null
}

export interface MyLeave {
  year: number | null
  balances: LeaveBalance[]
  items: LeaveItem[]
  leaveTypes: LeaveType[]
}

export interface LeaveList {
  items: LeaveItem[]
  counts: LeaveCounts
  leaveTypes: LeaveType[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface LeavePreview {
  days: number | null
  datesLabel: string
  fits: boolean
  message: string
  /** The balance after this request, in the backend's words ("20 of 20 days left"). */
  balanceLabel: string
}

/** The apply form's body (`POST /hr/leave` and `POST /hr/leave/preview`). */
export interface LeaveApplyBody {
  leave_type: string
  start_date: string
  /**
   * The "To" date: the day back at work (never sent together with `end_date`). One full day off =
   * the day after `start_date`; a half day = the same date as `start_date`.
   */
  return_date?: string
  /** `am` or `pm`, only for a one-day request. */
  half_day?: 'am' | 'pm' | null
  reason?: string
  /** HR / administrators applying for someone else: the employee's code. */
  employee?: string
}

export interface LeaveListParams {
  status?: string
  employee?: string
  leave_type?: string
  search?: string
  date_from?: string
  date_to?: string
  page?: number
  page_size?: number
}

function readType(raw: unknown): LeaveType | null {
  if (!isRaw(raw)) return null
  const code = text(raw.code ?? raw.leave_type ?? raw.id)
  if (!code) return null
  return {
    code,
    name: text(raw.name ?? raw.leave_name ?? raw.label) || code,
    color: color(raw.color ?? raw.colour),
    paid: raw.paid === undefined || raw.paid === null ? null : flag(raw.paid),
    allowanceRule: text(raw.allowance_rule),
  }
}

function readBalance(raw: unknown): LeaveBalance | null {
  if (!isRaw(raw)) return null
  const code = text(raw.code ?? raw.leave_type)
  const name = text(raw.name ?? raw.leave_name) || code
  if (!name) return null
  return {
    code,
    name,
    color: color(raw.color ?? raw.colour),
    daysPerYear: num(raw.days_per_year),
    taken: num(raw.taken),
    pending: num(raw.pending),
    remaining: num(raw.remaining),
    label: text(raw.label),
    entitlement: num(raw.entitlement),
    bankHolidays: num(raw.bank_holidays),
    daysPerWeek: num(raw.days_per_week),
    allowanceNote: text(raw.allowance_note),
  }
}

/** One leave request. A row with no id is dropped. */
export function readLeaveItem(raw: unknown): LeaveItem | null {
  if (!isRaw(raw)) return null
  const id = text(raw.id ?? raw.leave_id)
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
    leaveCode: text(raw.leave_type ?? raw.leave_code ?? raw.type_code),
    leaveName: text(raw.leave_name ?? raw.leave_type_name) || text(raw.leave_type),
    color: color(raw.color ?? raw.colour),
    startDate: text(raw.start_date),
    endDate: text(raw.end_date),
    returnDate: text(raw.return_date),
    returnLabel: text(raw.return_label),
    datesLabel: text(raw.dates_label),
    days: num(raw.days),
    halfDay: text(raw.half_day),
    status: text(raw.status).toLowerCase(),
    statusLabel: text(raw.status_label),
    reason: text(raw.reason),
    decisionNote: text(raw.decision_note),
    createdAt: text(
      raw.created_at ??
        raw.applied_at ??
        raw.requested_at ??
        raw.request_date ??
        raw.applied_on ??
        raw.submitted_at,
    ),
    canCancel: flag(raw.can_cancel),
    canDecide: flag(raw.can_decide),
  }
}

const readItems = (value: unknown): LeaveItem[] =>
  list(value).flatMap((raw) => {
    const item = readLeaveItem(raw)
    return item ? [item] : []
  })

const readTypes = (value: unknown): LeaveType[] =>
  list(value).flatMap((raw) => {
    const type = readType(raw)
    return type ? [type] : []
  })

/** `GET /hr/leave/me`: the signed-in person's balances, requests and leave types. */
export function readMyLeave(data: unknown): MyLeave {
  if (!isRaw(data) || (!Array.isArray(data.items) && !Array.isArray(data.balances))) {
    throw new ApiError('The leave answer was not in the expected form.')
  }
  return {
    year: num(data.year),
    balances: list(data.balances).flatMap((raw) => {
      const balance = readBalance(raw)
      return balance ? [balance] : []
    }),
    items: readItems(data.items),
    leaveTypes: readTypes(data.leave_types),
  }
}

/** `GET /hr/leave`: every employee's requests, the tab counts and the paging. */
export function readLeaveList(data: unknown): LeaveList {
  if (!isRaw(data) || !Array.isArray(data.items)) {
    throw new ApiError('The leave requests answer was not in the expected form.')
  }
  const counts = isRaw(data.counts) ? data.counts : {}
  const paging = isRaw(data.pagination) ? data.pagination : data
  const items = readItems(data.items)
  const pageSize = num(paging.page_size) ?? (items.length || 20)
  const total = num(paging.total) ?? num(counts.all) ?? items.length
  return {
    items,
    counts: {
      pending: num(counts.pending),
      approved: num(counts.approved),
      rejected: num(counts.rejected),
      cancelled: num(counts.cancelled),
      all: num(counts.all),
    },
    leaveTypes: readTypes(data.leave_types),
    page: num(paging.page) ?? 1,
    pageSize,
    total,
    totalPages: num(paging.total_pages) ?? Math.max(1, Math.ceil(total / pageSize)),
  }
}

/** The leave a write answers with (`leave`). */
export function readLeaveWrite(data: unknown): {
  leave: LeaveItem | null
  message: string
} {
  const root = isRaw(data) ? data : {}
  return { leave: readLeaveItem(root.leave), message: text(root.message) }
}

/** `POST /hr/leave/preview`: the days counted and whether they fit. */
export function readLeavePreview(data: unknown): LeavePreview {
  const root = isRaw(data) && isRaw(data.preview) ? data.preview : null
  if (!root) throw new ApiError('The leave preview was not in the expected form.')
  const balance = isRaw(root.balance) ? root.balance : {}
  return {
    days: num(root.days),
    datesLabel: text(root.dates_label),
    fits: flag(root.fits),
    message: text(root.message),
    balanceLabel: text(balance.label),
  }
}

/** One line of a request's timeline: when, who, and what happened. */
export interface LeaveTimelineEntry {
  when: string
  who: string
  /** The backend's own words ("Grace Lin approved it"). */
  what: string
}

/** `GET /hr/leave/{id}`: the request, what the viewer may do with it, and its timeline. */
export interface LeaveDetail {
  leave: LeaveItem
  timeline: LeaveTimelineEntry[]
  /** `null` when the backend says nothing: the button then shows and the backend decides. */
  canEdit: boolean | null
  /** Who asked, approved or last changed it, when the answer carries them. */
  requestedBy: string
  decidedBy: string
  message: string
}

/**
 * The body of `PUT /hr/leave/{id}`: the reason for the change is required, and only the fields that
 * change are sent next to it.
 */
export interface LeaveUpdateBody {
  change_reason: string
  leave_type?: string
  start_date?: string
  /** The return-to-work date; sent only when the "To" date changes. */
  return_date?: string
  /** `am` or `pm`; `null` makes it a whole day again. */
  half_day?: 'am' | 'pm' | null
  reason?: string
}

function readTimeline(value: unknown): LeaveTimelineEntry[] {
  return list(value).flatMap((raw) => {
    if (typeof raw === 'string')
      return raw.trim() ? [{ when: '', who: '', what: raw.trim() }] : []
    if (!isRaw(raw)) return []
    const what = text(
      raw.message ?? raw.description ?? raw.text ?? raw.what ?? raw.action ?? raw.event,
    )
    if (!what) return []
    return [
      {
        when: text(raw.at ?? raw.when ?? raw.created_at ?? raw.date ?? raw.time),
        who: firstPersonName(raw.by_name, raw.by, raw.user_name, raw.user, raw.actor),
        what,
      },
    ]
  })
}

/**
 * `GET /hr/leave/{id}`. The request sits under `leave` (or is the answer itself) and its timeline
 * under `timeline` (also tried: `history`, `events`), beside it or inside it. The field names are
 * assumptions to check in the Network tab.
 */
export function readLeaveDetail(data: unknown): LeaveDetail {
  const root = isRaw(data) ? data : {}
  const body = isRaw(root.leave) ? root.leave : root
  const leave = readLeaveItem(body)
  if (!leave) throw new ApiError('The leave details were not in the expected form.')
  const pick = (key: string) => root[key] ?? body[key]
  const can = pick('can_edit')
  return {
    leave,
    timeline: readTimeline(pick('timeline') ?? pick('history') ?? pick('events')),
    canEdit: can === undefined || can === null ? null : flag(can),
    requestedBy: firstPersonName(
      pick('requested_by'),
      pick('applied_by'),
      pick('created_by'),
    ),
    decidedBy: firstPersonName(pick('decided_by'), pick('approved_by')),
    message: text(root.message),
  }
}

/** One leave type as HRMS → Settings keeps it (`GET /hr/settings/leave-types`). */
export interface LeaveTypeSetting {
  code: string
  name: string
  color: string
  paid: boolean | null
  /** `null` when the type has no yearly allowance. */
  daysPerYear: number | null
  active: boolean | null
  /**
   * Read-only words from the backend, only on Annual Leave — why the allowance is what it is
   * (e.g. that 28 is the full-time figure). Empty when it sends none.
   */
  allowanceRule: string
}

/** The body of `POST /hr/settings/leave-types` (a new leave type). */
export interface LeaveTypeBody {
  code: string
  name: string
  /** Left out for a type with no yearly limit. */
  days_per_year?: number
  paid: boolean
  color?: string
}

/** The body of `PUT /hr/settings/leave-types/{code}`: only what changed (the code is in the path). */
export interface LeaveTypeUpdateBody {
  name?: string
  paid?: boolean
  days_per_year?: number
  color?: string
  active?: boolean
}

function readTypeSetting(raw: unknown): LeaveTypeSetting | null {
  if (!isRaw(raw)) return null
  const code = text(raw.code ?? raw.leave_type ?? raw.id)
  if (!code) return null
  const active = raw.active ?? raw.is_active
  return {
    code,
    name: text(raw.name ?? raw.label) || code,
    color: color(raw.color ?? raw.colour),
    paid: raw.paid === undefined || raw.paid === null ? null : flag(raw.paid),
    daysPerYear: num(raw.days_per_year ?? raw.allowance),
    active: active === undefined || active === null ? null : flag(active),
    allowanceRule: text(raw.allowance_rule),
  }
}

/**
 * `GET /hr/settings/leave-types`: the types (a list at the top, or under `leave_types` / `items` /
 * `types`). `days_per_year: null` means no yearly limit. A row with no code is dropped.
 */
export function readLeaveTypeSettings(data: unknown): LeaveTypeSetting[] {
  const rows = Array.isArray(data)
    ? data
    : isRaw(data)
      ? list(data.leave_types ?? data.items ?? data.types)
      : []
  return rows.flatMap((raw) => {
    const row = readTypeSetting(raw)
    return row ? [row] : []
  })
}

/** The answer of the add call: the new type when it is sent back, and the backend's message. */
export function readLeaveTypeWrite(data: unknown): {
  leaveType: LeaveTypeSetting | null
  message: string
} {
  if (!isRaw(data)) return { leaveType: null, message: '' }
  return {
    leaveType: readTypeSetting(data.leave_type ?? data.item ?? data.result ?? null),
    message: text(data.message),
  }
}
