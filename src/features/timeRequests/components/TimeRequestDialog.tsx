import { useMemo, useState } from 'react'
import { useIsAdmin } from '../../../hooks/useAccess.ts'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { ClockIcon, SpinnerIcon } from '../../../components/ui/icons.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'

import type { AttendanceRequestBody } from '../../../lib/api/attendanceRequests.ts'
import {
  useCreateTimeRequest,
  useRequestPreview,
  useStaffOptions,
} from '../hooks/useTimeRequests.ts'
import { todayText } from '../utils/format.ts'

const FIELD =
  'border-border bg-surface text-text focus:border-accent h-10 w-full rounded-lg border px-3 text-[0.85rem] font-normal outline-none disabled:opacity-60'
const REASON_MAX = 500
const LABEL = 'flex flex-col gap-1 text-[0.8rem] font-semibold'

interface TimeRequestDialogProps {
  /** The day to start on (a row's date); today when not given. */
  workDate?: string
  /**
   * Who the hours are for. `fixed`: a person already chosen (an HR user on someone's days); `pick`:
   * HR chooses on the form; left out: the signed-in person asks for themselves.
   */
  employee?: { mode: 'fixed'; ref: string; name: string } | { mode: 'pick' }
  onClose: () => void
  /** The backend confirmed it (its message, if any). */
  onDone: (message: string) => void
}

/**
 * **Request hours**: the day, start, end and a reason. While it is typed `POST
 * /hr/attendance/requests/preview` shows the backend's total (or why it can't be sent); only
 * **Send request** sends `POST /hr/attendance/requests` (never retried). HR entering hours for
 * someone adds `employee` — the backend approves those at once. A refusal shows its own message and
 * the window stays open with everything typed.
 */
export function TimeRequestDialog({
  workDate,
  employee,
  onClose,
  onDone,
}: TimeRequestDialogProps) {
  const [day, setDay] = useState(workDate || todayText())
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('')
  const [picked, setPicked] = useState('')
  const people = useStaffOptions(employee?.mode === 'pick')
  const { send, isSending, error, reset } = useCreateTimeRequest()
  const isAdmin = useIsAdmin()

  const who = employee?.mode === 'fixed' ? employee.ref : picked
  const forSomeone = employee !== undefined
  const needsPerson = forSomeone && !who

  const body = useMemo<AttendanceRequestBody | null>(() => {
    if (!day || !start || !end || needsPerson) return null
    return {
      work_date: day,
      start_time: start,
      end_time: end,
      ...(who ? { employee: who } : {}),
    }
  }, [day, start, end, who, needsPerson])
  const { preview, isChecking, error: previewError } = useRequestPreview(body)
  const refused = previewError !== null || preview?.valid === false

  const canSend =
    body !== null && reason.trim() !== '' && !refused && !isChecking && !isSending

  async function submit() {
    if (!body || !canSend) return
    try {
      const answer = await send({ ...body, reason: reason.trim() })
      onDone(answer.message)
    } catch {
      // The message is shown below (`error`); the window stays open.
    }
  }

  return (
    <Dialog
      title="Request hours"
      role="dialog"
      wide
      banded
      closeButton
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <ClockIcon width={18} height={18} />
        </span>
      }
      subtitle={
        employee?.mode === 'fixed'
          ? `Add the hours worked for ${employee.name}`
          : 'Add the hours you worked that the clock missed'
      }
      onClose={onClose}
      closeDisabled={isSending}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isSending}
            className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!canSend}
            className="bg-accent text-accent-contrast hover:bg-accent-hover inline-flex cursor-pointer items-center gap-2 rounded-lg border-none px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:cursor-default disabled:opacity-50"
          >
            {isSending && <SpinnerIcon width={14} height={14} className="animate-spin" />}
            {isSending ? 'Sending…' : 'Send request'}
          </button>
        </>
      }
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        {employee?.mode === 'pick' && (
          <SelectField
            id="time-request-employee"
            label="Employee"
            value={picked}
            options={[
              {
                value: '',
                label: people.isLoading ? 'Loading employees…' : 'Select an employee',
              },
              ...people.people.map((person) => ({
                value: person.ref,
                label: person.name,
              })),
            ]}
            onChange={(value) => {
              reset()
              setPicked(value)
            }}
            disabled={isSending}
          />
        )}

        <label className={LABEL}>
          <span className="text-text">Day</span>
          <input
            type="date"
            required
            value={day}
            disabled={isSending}
            onChange={(event) => {
              reset()
              setDay(event.target.value)
            }}
            className={FIELD}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>
            <span className="text-text">Start</span>
            <input
              type="time"
              required
              value={start}
              disabled={isSending}
              onChange={(event) => {
                reset()
                setStart(event.target.value)
              }}
              className={FIELD}
            />
          </label>
          <label className={LABEL}>
            <span className="text-text">End</span>
            <input
              type="time"
              required
              value={end}
              disabled={isSending}
              onChange={(event) => {
                reset()
                setEnd(event.target.value)
              }}
              className={FIELD}
            />
          </label>
        </div>

        {body && (
          <div role="status" aria-live="polite" className="min-h-6 text-[0.84rem]">
            {isChecking ? (
              <span className="text-text-muted inline-flex items-center gap-2">
                <SpinnerIcon width={14} height={14} className="animate-spin" />
                Checking…
              </span>
            ) : previewError ? (
              <span className="text-danger font-medium">{previewError}</span>
            ) : preview ? (
              <span
                className={`font-medium ${preview.valid ? 'text-accent' : 'text-danger'}`}
              >
                {[preview.total, preview.message].filter(Boolean).join(' — ') ||
                  (preview.valid ? 'These hours can be requested.' : '')}
              </span>
            ) : null}
          </div>
        )}

        <label className={LABEL}>
          <span className="text-text">Reason</span>
          <textarea
            rows={3}
            required
            maxLength={REASON_MAX}
            value={reason}
            disabled={isSending}
            placeholder="Why do the hours need adding?"
            onChange={(event) => setReason(event.target.value)}
            className="border-border bg-surface text-text focus:border-accent rounded-lg border px-3 py-2 text-[0.85rem] font-normal outline-none disabled:opacity-60"
          />
        </label>

        {(forSomeone || isAdmin) && (
          <p className="text-text-muted m-0 text-[0.78rem]">
            {forSomeone
              ? 'Hours entered for someone else are approved at once.'
              : 'Your own request is approved at once.'}
          </p>
        )}
        {error && <FormMessage tone="error">{error}</FormMessage>}
      </form>
    </Dialog>
  )
}
