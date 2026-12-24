import { useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { CalendarCheckIcon } from '../../../components/ui/icons.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import type { LeaveItem, LeaveType, LeaveUpdateBody } from '../../../lib/api/leave.ts'
import { useUpdateLeave } from '../hooks/useLeaveWrites.ts'
import { dayText, leaveTypeName, nextDay, partOfDayText } from '../utils/format.ts'

const FIELD =
  'border-border bg-surface text-text focus:border-accent h-9 rounded-lg border px-3 text-[0.85rem] font-normal outline-none'
const LABEL = 'flex flex-col gap-1 text-[0.78rem] font-semibold text-text'
const AREA =
  'border-border bg-surface text-text focus:border-accent rounded-lg border px-3 py-2 text-[0.85rem] font-normal outline-none'
const GHOST =
  'border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:opacity-50'
const SOLID =
  'bg-accent text-accent-contrast hover:bg-accent-hover cursor-pointer rounded-lg border-none px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50'
const REASON_MAX = 500

const halfOf = (value: string): '' | 'am' | 'pm' => {
  const half = value.trim().toLowerCase()
  return half === 'am' || half === 'pm' ? half : ''
}

interface LeaveEditDialogProps {
  item: LeaveItem
  leaveTypes: LeaveType[]
  onClose: () => void
  /** The backend confirmed it (its message, if any). */
  onDone: (message: string) => void
}

/**
 * HR / administrators correct a leave request (`PUT /hr/leave/{id}`). The form starts on what the
 * request says now; only a changed field is sent, and the backend requires a **reason for the
 * change**. Save asks first (old → new); only "Yes, update" sends the one request, never retried. A
 * refusal (overlap, not enough days, a decided request…) shows the backend's own message and the
 * window stays open.
 */
export function LeaveEditDialog({
  item,
  leaveTypes,
  onClose,
  onDone,
}: LeaveEditDialogProps) {
  const { save, isSaving, error, reset } = useUpdateLeave()
  const start = {
    type: item.leaveCode,
    from: item.startDate.slice(0, 10),
    // "To" is the day back at work; older answers without it fall back to the day after the last day off.
    to: (
      item.returnDate ||
      nextDay(item.endDate || item.startDate) ||
      item.startDate
    ).slice(0, 10),
    half: halfOf(item.halfDay),
    reason: item.reason,
  }
  const [type, setType] = useState(start.type)
  const [from, setFrom] = useState(start.from)
  const [to, setTo] = useState(start.to)
  const [half, setHalf] = useState<'' | 'am' | 'pm'>(start.half)
  const [reason, setReason] = useState(start.reason)
  const [why, setWhy] = useState('')
  const [asking, setAsking] = useState(false)

  // A one-day request returns the next day; a half day returns on its own day.
  const singleDay = !to || to === from || to === nextDay(from)
  const backwards = Boolean(from && to && to <= from && !half)
  const typeOptions = leaveTypes.some((option) => option.code === start.type)
    ? leaveTypes
    : [
        ...(start.type
          ? [{ code: start.type, name: leaveTypeName(item), color: '', paid: null }]
          : []),
        ...leaveTypes,
      ]

  const halfNow = singleDay ? half : ''
  // What the backend gets as the return date: a half day returns on its own day.
  const toNow = halfNow ? from : to

  const changes: { label: string; from: string; to: string }[] = []
  const nameOf = (code: string) =>
    typeOptions.find((option) => option.code === code)?.name ?? code
  if (type !== start.type)
    changes.push({ label: 'Leave type', from: nameOf(start.type), to: nameOf(type) })
  if (from !== start.from)
    changes.push({ label: 'Start date', from: dayText(start.from), to: dayText(from) })
  if (toNow !== start.to)
    changes.push({
      label: 'Return to work',
      from: dayText(start.to),
      to: dayText(toNow),
    })
  if (halfNow !== start.half)
    changes.push({
      label: 'Part of the day',
      from: partOfDayText(item),
      to: halfNow === 'am' ? 'Morning' : halfNow === 'pm' ? 'Afternoon' : 'Whole day',
    })
  if (reason.trim() !== start.reason.trim())
    changes.push({ label: 'Reason', from: start.reason || '—', to: reason.trim() || '—' })

  const missing = !from || !to || !type
  const blocked = changes.length === 0 || !why.trim() || backwards || missing

  const body: LeaveUpdateBody = {
    change_reason: why.trim(),
    ...(type !== start.type ? { leave_type: type } : {}),
    ...(from !== start.from ? { start_date: from } : {}),
    ...(toNow !== start.to ? { return_date: toNow } : {}),
    ...(halfNow !== start.half ? { half_day: halfNow || null } : {}),
    ...(reason.trim() !== start.reason.trim() ? { reason: reason.trim() } : {}),
  }

  async function confirm() {
    try {
      const answer = await save({ id: item.id, body })
      onDone(answer.message || 'The leave request was updated.')
    } catch {
      // Shown below as `error`; the window stays open.
    }
  }

  return (
    <Dialog
      title={asking ? 'Update this leave?' : 'Edit leave'}
      role="dialog"
      wide
      banded
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <CalendarCheckIcon width={18} height={18} />
        </span>
      }
      subtitle={[item.employeeName, leaveTypeName(item)].filter(Boolean).join(' · ')}
      onClose={onClose}
      closeDisabled={isSaving}
      footer={
        asking ? (
          <>
            <button
              type="button"
              data-autofocus
              onClick={() => {
                reset()
                setAsking(false)
              }}
              disabled={isSaving}
              className={GHOST}
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => void confirm()}
              disabled={isSaving}
              className={SOLID}
            >
              {isSaving ? 'Updating…' : 'Yes, update'}
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onClose} className={GHOST}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                reset()
                setAsking(true)
              }}
              disabled={blocked}
              className={SOLID}
            >
              Save changes
            </button>
          </>
        )
      }
    >
      {asking ? (
        <>
          <p className="m-0">
            The employee and their balance are updated, and the change is kept in the
            request&apos;s timeline.
          </p>
          <ul className="border-border bg-surface m-0 flex list-none flex-col gap-1.5 border p-3 text-[0.85rem]">
            {changes.map((change) => (
              <li key={change.label}>
                {change.label}: <span className="text-text-muted">{change.from}</span>
                {' → '}
                <strong>{change.to}</strong>
              </li>
            ))}
            <li>
              Reason for the change: <strong>{why.trim()}</strong>
            </li>
          </ul>
        </>
      ) : (
        <>
          <SelectField
            compact
            id="leave-edit-type"
            label="Leave type"
            value={type}
            options={typeOptions.map((option) => ({
              value: option.code,
              label: option.name,
            }))}
            onChange={setType}
          />
          <div className="grid grid-cols-2 gap-3">
            <label className={LABEL}>
              From
              <input
                type="date"
                value={from}
                onChange={(event) => {
                  setFrom(event.target.value)
                  if (half) setTo(event.target.value)
                }}
                className={FIELD}
              />
            </label>
            <label className={LABEL}>
              To (Return-to-work date)
              <input
                type="date"
                value={half ? from : to}
                min={nextDay(from) || undefined}
                disabled={Boolean(half)}
                onChange={(event) => {
                  setTo(event.target.value)
                  if (event.target.value && event.target.value !== nextDay(from))
                    setHalf('')
                }}
                className={FIELD}
              />
            </label>
          </div>
          {backwards && (
            <FormMessage tone="error">
              The return-to-work date must be after the first day off. For one day off,
              return the next day.
            </FormMessage>
          )}
          {singleDay && (
            <SelectField
              compact
              id="leave-edit-half"
              label="Part of the day"
              value={half}
              options={[
                { value: '', label: 'Whole day' },
                { value: 'am', label: 'Morning only' },
                { value: 'pm', label: 'Afternoon only' },
              ]}
              onChange={(value) => {
                const next = value as '' | 'am' | 'pm'
                setHalf(next)
                // Back to a whole day: the return date moves to the next day.
                if (!next && to === from) setTo(nextDay(from))
              }}
            />
          )}
          <label className={LABEL}>
            Reason
            <textarea
              rows={2}
              maxLength={REASON_MAX}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className={AREA}
            />
          </label>
          <label className={LABEL}>
            Reason for the change (required)
            <textarea
              rows={2}
              maxLength={REASON_MAX}
              required
              placeholder="Why is this request being corrected?"
              value={why}
              onChange={(event) => setWhy(event.target.value)}
              className={AREA}
            />
          </label>
        </>
      )}
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>
  )
}
