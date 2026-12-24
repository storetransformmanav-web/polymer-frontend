import { useMemo, useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { CalendarCheckIcon } from '../../../components/ui/icons.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import type { LeaveApplyBody, LeaveType } from '../../../lib/api/leave.ts'
import { useApplyLeave, useLeavePreview } from '../hooks/useLeaveWrites.ts'
import { nextDay, returnDateToSend } from '../utils/format.ts'

const FIELD =
  'border-border bg-surface text-text focus:border-accent h-9 rounded-lg border px-3 text-[0.85rem] font-normal outline-none'
const LABEL = 'flex flex-col gap-1 text-[0.78rem] font-semibold text-text'
const REASON_MAX = 500

interface LeaveApplyDialogProps {
  leaveTypes: LeaveType[]
  onClose: () => void
  onDone: (message: string) => void
}

/**
 * Apply for leave: a type, the dates (an end date is optional; a one-day request can be a half day)
 * and a reason. Once the dates are in, `POST /hr/leave/preview` says how many days it is and whether
 * it fits the balance; when it does not, the backend's message shows in red and Submit stays off.
 * Only Submit sends `POST /hr/leave` (never retried); a refusal (overlap, no working days…) shows the
 * backend's message and the form stays open.
 */
export function LeaveApplyDialog({ leaveTypes, onClose, onDone }: LeaveApplyDialogProps) {
  const { apply, isApplying, error, reset } = useApplyLeave()
  const [type, setType] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [half, setHalf] = useState<'' | 'am' | 'pm'>('')
  const [reason, setReason] = useState('')

  // One day off means returning the next day, so a half day is offered for that case too.
  const singleDay = !end || end === start || end === nextDay(start)
  const rangeBackwards = Boolean(!half && start && end && end <= start)

  // The preview's body: the apply body without the reason, so typing a reason asks nothing.
  const previewBody = useMemo<LeaveApplyBody | null>(() => {
    if (!type || !start || rangeBackwards) return null
    return {
      leave_type: type,
      start_date: start,
      // "To" is the day back at work: the next day for one full day off, the start day for a half day.
      return_date: returnDateToSend(start, end, Boolean(singleDay && half)),
      ...(singleDay && half ? { half_day: half } : {}),
    }
  }, [type, start, end, half, singleDay, rangeBackwards])
  const check = useLeavePreview(previewBody)

  const blocked =
    !previewBody ||
    check.isChecking ||
    Boolean(check.error) ||
    check.preview?.fits === false

  async function submit() {
    if (!previewBody) return
    try {
      const answer = await apply({
        ...previewBody,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      })
      onDone(answer.message || 'Your leave request was sent for approval.')
    } catch {
      // Shown below as `error`; the form stays open.
    }
  }

  return (
    <Dialog
      title="Apply for leave"
      role="dialog"
      wide
      banded
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <CalendarCheckIcon width={18} height={18} />
        </span>
      }
      subtitle="Your manager or HR approves it. You can cancel it while it is waiting."
      onClose={onClose}
      closeDisabled={isApplying}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isApplying}
            className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={blocked || isApplying}
            className="bg-accent text-accent-contrast hover:bg-accent-hover cursor-pointer rounded-lg border-none px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isApplying ? 'Sending…' : 'Submit request'}
          </button>
        </>
      }
    >
      <SelectField
        compact
        id="leave-apply-type"
        label="Leave type"
        value={type}
        options={[
          { value: '', label: 'Choose a type…' },
          ...leaveTypes.map((option) => ({ value: option.code, label: option.name })),
        ]}
        onChange={(value) => {
          reset()
          setType(value)
        }}
      />
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          From (First day off work)
          <input
            type="date"
            value={start}
            onChange={(event) => {
              reset()
              setStart(event.target.value)
            }}
            className={FIELD}
          />
        </label>
        <label className={LABEL}>
          To (Return-to-work date)
          <input
            type="date"
            value={end}
            min={nextDay(start) || undefined}
            onChange={(event) => {
              reset()
              setEnd(event.target.value)
              if (event.target.value && event.target.value !== nextDay(start)) setHalf('')
            }}
            className={FIELD}
          />
        </label>
      </div>
      {rangeBackwards && (
        <FormMessage tone="error">
          The return-to-work date must be after the first day off. For one day off, return
          the next day.
        </FormMessage>
      )}
      {singleDay && start && (
        <SelectField
          compact
          id="leave-apply-half"
          label="Part of the day"
          value={half}
          options={[
            { value: '', label: 'Whole day' },
            { value: 'am', label: 'Morning only' },
            { value: 'pm', label: 'Afternoon only' },
          ]}
          onChange={(value) => setHalf(value as '' | 'am' | 'pm')}
        />
      )}
      <label className={LABEL}>
        Reason (optional)
        <textarea
          rows={2}
          maxLength={REASON_MAX}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="border-border bg-surface text-text focus:border-accent rounded-lg border px-3 py-2 text-[0.85rem] font-normal outline-none"
        />
      </label>

      {check.isChecking && (
        <p role="status" className="text-text-muted m-0 text-[0.82rem]">
          Checking your balance…
        </p>
      )}
      {check.preview && !check.isChecking && (
        <p
          role="status"
          className={`m-0 rounded-lg px-3 py-2 text-[0.84rem] ${
            check.preview.fits ? 'bg-accent-tint text-accent' : 'bg-danger-bg text-danger'
          }`}
        >
          {check.preview.message ||
            [
              check.preview.days !== null
                ? `${check.preview.days} day${check.preview.days === 1 ? '' : 's'}`
                : '',
              check.preview.datesLabel,
              check.preview.balanceLabel,
            ]
              .filter(Boolean)
              .join(' · ')}
        </p>
      )}
      {check.error && <FormMessage tone="error">{check.error}</FormMessage>}
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>
  )
}
