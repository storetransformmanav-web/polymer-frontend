import { useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { InfoIcon } from '../../../components/ui/icons.tsx'
import type { AttendanceRequest } from '../../../lib/api/attendanceRequests.ts'
import { useTimeRequestAction, type TimeRequestAction } from '../hooks/useTimeRequests.ts'
import { dayText, rangeText } from '../utils/format.ts'

const REASON_MAX = 500

const WORDS: Record<
  TimeRequestAction,
  { title: string; yes: string; question: string; tone: string; reason: boolean }
> = {
  approve: {
    title: 'Approve these hours?',
    yes: 'Yes, approve',
    question: 'The hours are added to the employee’s attendance for that day.',
    tone: 'bg-accent text-accent-contrast hover:bg-accent-hover',
    reason: false,
  },
  reject: {
    title: 'Reject these hours?',
    yes: 'Yes, reject',
    question: 'The employee is told it was rejected, with the reason you give.',
    tone: 'bg-danger text-white hover:opacity-90',
    reason: true,
  },
  cancel: {
    title: 'Cancel this request?',
    yes: 'Yes, cancel it',
    question: 'The request is withdrawn and no hours are added.',
    tone: 'bg-danger text-white hover:opacity-90',
    reason: false,
  },
}

interface Props {
  item: AttendanceRequest
  action: TimeRequestAction
  onClose: () => void
  /** The backend confirmed it (its message, if any). */
  onDone: (message: string) => void
}

/**
 * Approve, reject or cancel one request: asks first, and only "Yes" sends the one request. Rejecting
 * needs a reason. A refusal shows the backend's own message inside the question, which stays open.
 */
export function TimeRequestActionDialog({ item, action, onClose, onDone }: Props) {
  const words = WORDS[action]
  const { run, isRunning, error } = useTimeRequestAction()
  const [reason, setReason] = useState('')
  const missing = words.reason && !reason.trim()

  async function confirm() {
    try {
      const answer = await run({
        id: item.id,
        action,
        reason: words.reason ? reason.trim() : undefined,
      })
      onDone(answer.message)
    } catch {
      // The message is shown below (`error`); the question stays open.
    }
  }

  return (
    <Dialog
      title={words.title}
      banded
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <InfoIcon width={18} height={18} />
        </span>
      }
      subtitle={`${item.employeeName || 'Employee'} · ${dayText(item.workDate)} · ${rangeText(item)}${item.total ? ` · ${item.total}` : ''}`}
      onClose={onClose}
      closeDisabled={isRunning}
      footer={
        <>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            disabled={isRunning}
            className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:opacity-50"
          >
            Keep as it is
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={isRunning || missing}
            className={`cursor-pointer rounded-lg border-none px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:opacity-50 ${words.tone}`}
          >
            {isRunning ? 'Working…' : words.yes}
          </button>
        </>
      }
    >
      <p className="m-0">{words.question}</p>
      {item.reason && (
        <p className="text-text m-0 text-[0.82rem]">
          <span className="text-text-muted">Reason given: </span>
          {item.reason}
        </p>
      )}
      {words.reason && (
        <label className="flex flex-col gap-1 text-[0.8rem] font-semibold">
          <span className="text-text">Reason</span>
          <textarea
            rows={2}
            required
            maxLength={REASON_MAX}
            placeholder="Why are you rejecting it?"
            value={reason}
            disabled={isRunning}
            onChange={(event) => setReason(event.target.value)}
            className="border-border bg-surface text-text focus:border-accent rounded-lg border px-3 py-2 text-[0.85rem] font-normal outline-none"
          />
        </label>
      )}
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>
  )
}
