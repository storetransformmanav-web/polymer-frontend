import { useState } from 'react'
import { useIsAdmin } from '../../../hooks/useAccess.ts'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { ClockIcon, SpinnerIcon } from '../../../components/ui/icons.tsx'
import {
  useAddPunch,
  useCreateTimeRequest,
  useMissingTaps,
} from '../hooks/useTimeRequests.ts'
import { dayText, timeText } from '../utils/format.ts'

const FIELD =
  'border-border bg-surface text-text focus:border-accent h-10 w-full rounded-lg border px-3 text-[0.85rem] font-normal outline-none disabled:opacity-60'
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
  onClose: () => void
  /** `endTime` is what was asked for; `approved` when it already counts. */
  onDone: (message: string, endTime: string, approved: boolean) => void
}

/** "17:05" or "2026-12-08T17:05:00" → "17:05". */
const clock = (value: string) => /(\d{2}:\d{2})/.exec(value)?.[1] ?? ''

/**
 * **Add Check Out**: the end time and a reason, sent as `POST /hr/attendance/requests` (with
 * `employee` only for someone else). HR on someone else's day whose `missing_taps` has `break_out`
 * adds the Break Out and then the Check Out with `POST /hr/attendance/punches`. Nothing is retried.
 */
export function CheckOutDialog({ day, employee, onClose, onDone }: CheckOutDialogProps) {
  const [breakEnd, setBreakEnd] = useState('')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('')
  const [breakAdded, setBreakAdded] = useState(false)
  const taps = useMissingTaps(employee?.ref ?? '', day.workDate)
  const request = useCreateTimeRequest()
  const isAdmin = useIsAdmin()
  const punch = useAddPunch()

  // Only HR adds taps; "added" keeps the break from being sent twice after a failed check out.
  const needsBreak =
    !!employee && !breakAdded && (taps.missing?.includes('break_out') ?? false)
  const viaPunches = needsBreak || breakAdded
  const sending = request.isSending || punch.isSending
  const waiting = !!employee && !breakAdded && taps.missing === null
  const breakStart = clock(day.openBreak)
  const checkIn = clock(day.checkIn)

  const problem =
    needsBreak && !breakEnd
      ? 'Enter the break end time.'
      : needsBreak && breakStart && breakEnd <= breakStart
        ? `The break end must be after ${timeText(breakStart)}.`
        : !end
          ? 'Enter the check out time.'
          : checkIn && end <= checkIn
            ? `Check out must be after check in (${timeText(checkIn)}).`
            : needsBreak && end <= breakEnd
              ? 'Check out must be after the break end.'
              : !reason.trim()
                ? 'Enter a reason.'
                : ''
  const [tried, setTried] = useState(false)

  async function submit() {
    setTried(true)
    if (problem || waiting || sending) return
    const why = reason.trim()
    try {
      if (viaPunches && employee) {
        const at = (time: string) => `${day.workDate}T${time}:00`
        if (needsBreak) {
          await punch.send({
            employee: employee.ref,
            action: 'break_out',
            punched_at: at(breakEnd),
            reason: why,
          })
          setBreakAdded(true)
        }
        const answer = await punch.send({
          employee: employee.ref,
          action: 'check_out',
          punched_at: at(end),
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
        : day.openBreak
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
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <ClockIcon width={18} height={18} />
        </span>
      }
      subtitle={[
        employee?.name,
        dayText(day.workDate),
        checkIn && `checked in ${timeText(checkIn)}`,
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
        <p className="text-text m-0 text-[0.82rem]">{note}</p>
        {needsBreak && (
          <label className={LABEL}>
            Break end time
            <input
              type="time"
              value={breakEnd}
              disabled={sending}
              onChange={(event) => setBreakEnd(event.target.value)}
              className={FIELD}
            />
          </label>
        )}
        <label className={LABEL}>
          Check out time
          <input
            type="time"
            value={end}
            disabled={sending}
            onChange={(event) => setEnd(event.target.value)}
            className={FIELD}
          />
        </label>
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
        {taps.error && <FormMessage tone="error">{taps.error}</FormMessage>}
        {error && <FormMessage tone="error">{error}</FormMessage>}
      </form>
    </Dialog>
  )
}
