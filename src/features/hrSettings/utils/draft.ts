import type {
  HrGeneralBody,
  HrGeneralSettings,
  HrHoliday,
  HrRoleScheduleBody,
  HrRoleSettings,
} from '../../../lib/api/endpoints.ts'
import { DASH, minutes, weekDays, type WeekDay } from './format.ts'

/** One value the question shows: what it is, now and after saving. */
export interface SettingChange {
  label: string
  from: string
  to: string
}

export type FieldErrors = Partial<Record<string, string>>

const asText = (value: number | null | undefined) =>
  typeof value === 'number' ? String(value) : ''

/** "09:00:00" → "09:00", the form a time box takes. */
const asTime = (value: string | null | undefined) => (value ?? '').slice(0, 5)

function wholeMinutes(value: string): string | undefined {
  return /^\d+$/.test(value.trim()) ? undefined : 'Enter whole minutes, 0 or more.'
}

// --- A role's schedule --------------------------------------------------------------------------

export interface RoleDraft {
  /** The week as the answer lists it, each day on or off. */
  days: WeekDay[]
  dailyHours: string
  shiftStart: string
  lateGrace: string
}

export const roleDraft = (role: HrRoleSettings): RoleDraft => ({
  days: weekDays(role.working_days ?? [], role.week_off_days ?? []),
  dailyHours: asText(role.daily_hours),
  shiftStart: asTime(role.shift_start),
  lateGrace: asText(role.late_grace_minutes),
})

const working = (days: WeekDay[]) => days.filter((day) => day.working)

export function roleErrors(draft: RoleDraft): FieldErrors {
  const errors: FieldErrors = {}
  const hours = Number(draft.dailyHours)
  if (draft.dailyHours.trim() === '' || !Number.isFinite(hours) || hours <= 0) {
    errors.dailyHours = 'Enter the daily hours.'
  } else if (!Number.isInteger(hours * 4)) {
    errors.dailyHours = 'Use quarter hours, such as 8, 8.25, 8.5 or 8.75.'
  }
  const late = wholeMinutes(draft.lateGrace)
  if (late) errors.lateGrace = late
  return errors
}

export function roleChanges(draft: RoleDraft, role: HrRoleSettings): SettingChange[] {
  const before = roleDraft(role)
  const names = (days: WeekDay[]) =>
    working(days)
      .map((day) => day.label)
      .join(', ') || DASH
  const hours = (value: string) => (value.trim() ? `${Number(value)} hours` : DASH)
  const grace = (value: string) => (value.trim() ? minutes(Number(value)) : DASH)

  return [
    { label: 'Working days', from: names(before.days), to: names(draft.days) },
    {
      label: 'Daily hours',
      from: hours(before.dailyHours),
      to: hours(draft.dailyHours),
    },
    {
      label: 'Shift start',
      from: before.shiftStart || DASH,
      to: draft.shiftStart || DASH,
    },
    { label: 'Late grace', from: grace(before.lateGrace), to: grace(draft.lateGrace) },
  ].filter((change) => change.from !== change.to)
}

export function roleBody(draft: RoleDraft, role: HrRoleSettings): HrRoleScheduleBody {
  const body: HrRoleScheduleBody = {
    working_days: working(draft.days).map((day) => day.key),
    daily_hours: Number(draft.dailyHours),
    late_grace_minutes: Number(draft.lateGrace),
  }
  if (draft.shiftStart) body.shift_start = draft.shiftStart
  else if (role.shift_start) body.shift_start = null
  return body
}

// --- A holiday's name ---------------------------------------------------------------------------

export interface RenameDraft {
  name: string
}

export const renameDraft = (holiday: HrHoliday): RenameDraft => ({ name: holiday.name })

export const renameErrors = (draft: RenameDraft): FieldErrors =>
  draft.name.trim() ? {} : { name: 'Enter the holiday name.' }

export const renameChanges = (draft: RenameDraft, holiday: HrHoliday): SettingChange[] =>
  draft.name.trim() === holiday.name.trim()
    ? []
    : [{ label: 'Holiday name', from: holiday.name, to: draft.name.trim() || DASH }]

// --- Overtime rules -----------------------------------------------------------------------------

export interface GeneralDraft {
  overtimeGrace: string
  shortGrace: string
}

export const generalDraft = (
  general: HrGeneralSettings | null | undefined,
): GeneralDraft => ({
  overtimeGrace: asText(general?.overtime_grace_minutes),
  shortGrace: asText(general?.short_hours_grace_minutes),
})

export function generalErrors(draft: GeneralDraft): FieldErrors {
  const errors: FieldErrors = {}
  const overtime = wholeMinutes(draft.overtimeGrace)
  const short = wholeMinutes(draft.shortGrace)
  if (overtime) errors.overtimeGrace = overtime
  if (short) errors.shortGrace = short
  return errors
}

export function generalChanges(
  draft: GeneralDraft,
  general: HrGeneralSettings | null | undefined,
): SettingChange[] {
  const before = generalDraft(general)
  const text = (value: string) => (value.trim() ? minutes(Number(value)) : DASH)
  return [
    {
      label: 'Overtime grace',
      from: text(before.overtimeGrace),
      to: text(draft.overtimeGrace),
    },
    {
      label: 'Short hours grace',
      from: text(before.shortGrace),
      to: text(draft.shortGrace),
    },
  ].filter((change) => change.from !== change.to)
}

export const generalBody = (draft: GeneralDraft): HrGeneralBody => ({
  overtime_grace_minutes: Number(draft.overtimeGrace),
  short_hours_grace_minutes: Number(draft.shortGrace),
})
