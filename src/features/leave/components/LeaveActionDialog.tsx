import { useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { InfoIcon } from '../../../components/ui/icons.tsx'
import type { LeaveItem } from '../../../lib/api/leave.ts'
import { useLeaveAction, type LeaveAction } from '../hooks/useLeaveWrites.ts'
import { datesText, leaveTypeName } from '../utils/format.ts'

const NOTE_MAX = 500

const WORDS: Record<
  LeaveAction,
  { title: string; yes: string; question: string; tone: string }
> = {
  approve: {
    title: 'Approve this leave?',
    yes: 'Yes, approve',
    question: 'The days are taken from the employee’s balance.',
    tone: 'bg-accent text-accent-contrast hover:bg-accent-hover',
  },
  reject: {
    title: 'Reject this leave?',
    yes: 'Yes, reject',
    question:
      'The employee is told it was rejected. Nothing is taken from their balance.',
    tone: 'bg-danger text-white hover:opacity-90',
  },
  cancel: {
    title: 'Cancel this leave?',
    yes: 'Yes, cancel it',
    question: 'The request is withdrawn and any days held for it go back to the balance.',
    tone: 'bg-danger text-white hover:opacity-90',
  },
}

interface LeaveActionDialogProps {
  item: LeaveItem
  action: LeaveAction
  onClose: () => void
  /** The backend confirmed it (its message, if any). */
  onDone: (message: string) => void
}

/**
 * Approve, reject or cancel one request: asks first, takes a note (a required reason to cancel), and
 * only "Yes" sends the one request. A refusal (409 "no longer pending", 422 "not enough days"…) shows the backend's
 * own message inside the question, which stays open.
 */
export function LeaveActionDialog({
  item,
  action,
  onClose,
  onDone,
}: LeaveActionDialogProps) {
  const words = WORDS[action]
  const { run, isRunning, error } = useLeaveAction()
  const [note, setNote] = useState('')
  // The backend refuses to cancel a request without a reason.
  const reasonRequired = action === 'cancel'
  const reasonMissing = reasonRequired && !note.trim()

  async function confirm() {
    try {
      const answer = await run({ id: item.id, action, note: note.trim() || undefined })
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
      subtitle={`${item.employeeName || 'Employee'} · ${leaveTypeName(item)} · ${datesText(item)}`}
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
            disabled={isRunning || reasonMissing}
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
      <label className="flex flex-col gap-1 text-[0.8rem] font-semibold">
        <span className="text-text">{reasonRequired ? 'Reason' : 'Note (optional)'}</span>
        <textarea
          rows={2}
          maxLength={NOTE_MAX}
          required={reasonRequired}
          placeholder={reasonRequired ? 'Why are you cancelling?' : undefined}
          value={note}
          disabled={isRunning}
          onChange={(event) => setNote(event.target.value)}
          className="border-border bg-surface text-text focus:border-accent rounded-lg border px-3 py-2 text-[0.85rem] font-normal outline-none"
        />
      </label>
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>
  )
}
