import { useState } from 'react'
import { useIsAdmin, useIsAdminOrHr } from '../../../hooks/useAccess.ts'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { CheckCircleIcon, ClockIcon, SpinnerIcon } from '../../../components/ui/icons.tsx'
import {
  useAddPunch,
  useCreateTimeRequest,
  useMissingTaps,
} from '../hooks/useTimeRequests.ts'
import { dayText, timeText } from '../utils/format.ts'
import { TimeField } from './TimeField.tsx'

const LABEL = 'text-text flex flex-col gap-1 text-[0.8rem] font-semibold'
const REASON_MAX = 500

export interface CheckOutDay {
  workDate: string
  /** "HH:MM" (or ""), as the day's row has them. */
  checkIn: string
  /** The start of a break that was never ended, or "". */
  openBreak: string
}

interface CheckOutDialogProps {
  day: CheckOutDay
  /** HR or an administrator on someone else's day: the person's code. Left out for your own. */
  employee?: { ref: string; name: string }
  /** Your own code, so what your day is missing can be checked too. */
  ownRef?: string
  onClose: () => void
  /** `endTime` is what was asked for; `approved` when it already counts. */
  onDone: (message: string, endTime: string, approved: boolean) => void
}

/** "17:05" or "2026-12-08T17:05:00" → "17:05". */
const clock = (value: string) => /(\d{2}:\d{2})/.exec(value)?.[1] ?? ''

/** "2026-12-31" → "2027-01-01". */
const nextDate = (date: string) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

/**
 * **Add Check Out**: the day's `missing_taps` are read as the window opens. With only the check out
 * missing it asks for that time and a reason, sent as `POST /hr/attendance/requests` (with
 * `employee` only for someone else). With `break_out` missing too, HR and administrators also give
 * the break end, and both are added with `POST /hr/attendance/punches`. Nothing is retried.
 */
export function CheckOutDialog({
  day,
  employee,
  ownRef,
  onClose,
  onDone,
}: CheckOutDialogProps) {
  const [breakEnd, setBreakEnd] = useState('')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('')
  const [breakAdded, setBreakAdded] = useState(false)
  const request = useCreateTimeRequest()
  const isAdmin = useIsAdmin()
  const punch = useAddPunch()
  const isAdminOrHr = useIsAdminOrHr()
  const canAddTaps = !!employee || isAdminOrHr
  const ref = employee?.ref ?? (canAddTaps ? (ownRef ?? '') : '')
  const taps = useMissingTaps(ref, day.workDate)
  // An answer that lists nothing says nothing: the day's own row then shows an open break.
  const breakMissing =
    taps.missing !== null &&
    (taps.missing.includes('break_out') || (taps.missing.length === 0 && !!day.openBreak))

  // Only HR adds taps; "added" keeps the break from being sent twice after a failed check out.
  const needsBreak = canAddTaps && !breakAdded && breakMissing
  const viaPunches = needsBreak || breakAdded
  const sending = request.isSending || punch.isSending
  // Your own check out can still be asked for when the day can't be read.
  const waiting =
    !!ref && !breakAdded && taps.missing === null && (!!employee || !taps.error)
  const breakStart = clock(day.openBreak)
  const checkIn = clock(day.checkIn)

  // A time before the shift's start can only be after midnight, which only a punch can carry.
  const beforeStart =
    !!end &&
    ((!!checkIn && end <= checkIn) || (viaPunches && !!breakEnd && end < breakEnd))
  const [afterMidnight, setAfterMidnight] = useState(false)
  const nextDay = viaPunches && beforeStart && afterMidnight

  const problem =
    needsBreak && !breakEnd
      ? 'Enter the break end time.'
      : needsBreak && breakStart && breakEnd <= breakStart
        ? `The break end must be after ${timeText(breakStart)}.`
        : !end
          ? 'Enter the check out time.'
          : !nextDay && checkIn && end <= checkIn
            ? `Check out must be after check in (${timeText(checkIn)}).`
            : !nextDay && beforeStart
              ? 'Check out can’t be before the break end.'
              : !reason.trim()
                ? 'Enter a reason.'
                : ''
  const [tried, setTried] = useState(false)

  async function submit() {
    setTried(true)
    if (problem || waiting || sending) return
    const why = reason.trim()
    try {
      if (viaPunches) {
        const at = (time: string, date = day.workDate) => `${date}T${time}:00`
        if (needsBreak) {
          await punch.send({
            employee: ref,
            action: 'break_out',
            punched_at: at(breakEnd),
            reason: why,
          })
          setBreakAdded(true)
        }
        const answer = await punch.send({
          employee: ref,
          action: 'check_out',
          punched_at: at(end, nextDay ? nextDate(day.workDate) : day.workDate),
          reason: why,
        })
        onDone(answer.message, end, true)
      } else {
        const answer = await request.send({
          work_date: day.workDate,
          end_time: end,
          reason: why,
          ...(employee ? { employee: employee.ref } : {}),
        })
        const approved = !!employee || answer.request?.status === 'approved'
        onDone(answer.message, end, approved)
      }
    } catch {
      // The backend's message is shown below; the window keeps what was typed.
    }
  }

  const note = needsBreak
    ? 'The break end is missing too. It is added first, then the check out.'
    : breakAdded
      ? 'The break end was added. Send the check out.'
      : employee
        ? 'Hours HR adds for someone else are approved at once.'
        : breakMissing || day.openBreak
          ? 'The break end is also missing. Only HR can add it, so mention the time in the reason.'
          : isAdmin
            ? 'Your own request is approved at once.'
            : 'HR reviews your request before it counts.'
  const error = punch.error || request.error

  return (
    <Dialog
      title="Add Check Out"
      role="dialog"
      banded
      closeButton
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg">
          <ClockIcon width={22} height={22} />
        </span>
      }
      subtitle={[
        employee?.name,
        dayText(day.workDate),
        checkIn && `Checked in at ${timeText(checkIn)}`,
      ]
        .filter(Boolean)
        .join(' · ')}
      onClose={onClose}
      closeDisabled={sending}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={sending || waiting}
            className="bg-accent text-accent-contrast hover:bg-accent-hover inline-flex cursor-pointer items-center gap-2 rounded-lg border-none px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:cursor-default disabled:opacity-50"
          >
            {(sending || (waiting && !taps.error)) && (
              <SpinnerIcon width={14} height={14} className="animate-spin" />
            )}
            {needsBreak ? 'Add both' : employee ? 'Add check out' : 'Send request'}
          </button>
        </>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <p className="bg-accent-tint text-text m-0 flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[0.85rem]">
          <CheckCircleIcon width={18} height={18} className="text-accent shrink-0" />
          {note}
        </p>
        {needsBreak && (
          <TimeField
            label="Break end time"
            value={breakEnd}
            disabled={sending}
            onChange={setBreakEnd}
          />
        )}
        <TimeField
          label="Check out time"
          value={end}
          disabled={sending}
          onChange={setEnd}
        />
        {viaPunches && beforeStart && (
          <label className="text-text flex cursor-pointer items-center gap-2 text-[0.82rem]">
            <input
              type="checkbox"
              checked={afterMidnight}
              disabled={sending}
              onChange={(event) => setAfterMidnight(event.target.checked)}
              className="accent-accent h-4 w-4"
            />
            Check out was after midnight, on {dayText(nextDate(day.workDate))}
          </label>
        )}
        <label className={LABEL}>
          Reason
          <textarea
            rows={3}
            maxLength={REASON_MAX}
            value={reason}
            disabled={sending}
            placeholder="Forgot to check out"
            onChange={(event) => setReason(event.target.value)}
            className="border-border bg-surface text-text focus:border-accent rounded-lg border px-3 py-2 text-[0.85rem] font-normal outline-none disabled:opacity-60"
          />
        </label>
        {tried && problem && <FormMessage tone="error">{problem}</FormMessage>}
        {employee && taps.error && <FormMessage tone="error">{taps.error}</FormMessage>}
        {error && <FormMessage tone="error">{error}</FormMessage>}
      </form>
    </Dialog>
  )
}
