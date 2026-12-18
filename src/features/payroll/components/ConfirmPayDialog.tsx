import { useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { CheckCircleIcon } from '../../../components/ui/icons.tsx'
import { ApiError } from '../../../lib/api/ApiError.ts'
import type { PayrollConfirmationStatus } from '../../../lib/api/payroll.ts'
import { MAX_TEXT } from '../../../lib/inputLimits.ts'
import {
  sentConfirmationKey,
  useConfirmPayroll,
  useSentConfirmations,
} from '../hooks/usePayroll.ts'
import { notSaved } from '../utils/confirmation.ts'

const BUTTON =
  'cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const GHOST = `${BUTTON} border-border bg-bg text-text hover:border-accent`
const SOLID = `${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`
const NAMES_SHOWN = 8

export interface ConfirmRequest {
  status: PayrollConfirmationStatus
  employees: { code: string; name: string }[]
}

interface ConfirmPayDialogProps {
  request: ConfirmRequest
  /** The first day of the month on screen (`YYYY-MM-DD`), as the backend answered it. */
  dateFrom: string
  periodLabel: string
  onClose: () => void
  onDone: (message: string) => void
}

/**
 * Asks before setting pay to Confirmed or Not confirmed; only the second button sends
 * `POST /hr/payroll/confirm`. When the backend warns (a missing check-out, a waiting request) the
 * warning stays in the window and **Confirm anyway** sends it again with `accept_warnings`.
 */
export function ConfirmPayDialog({
  request,
  dateFrom,
  periodLabel,
  onClose,
  onDone,
}: ConfirmPayDialogProps) {
  const confirming = request.status === 'confirmed'
  const [reason, setReason] = useState('')
  const [warnings, setWarnings] = useState<string[]>([])
  const [anyway, setAnyway] = useState(false)
  // Nothing more this window can do: the backend refused, warnings accepted or not.
  const [stuck, setStuck] = useState(false)
  const write = useConfirmPayroll()
  const { remember } = useSentConfirmations()
  const count = request.employees.length
  const who = `${count} ${count === 1 ? 'employee' : 'employees'}`
  const names = request.employees.slice(0, NAMES_SHOWN).map((item) => item.name)
  const more = count - names.length

  async function send() {
    const codes = request.employees.map((item) => item.code)
    try {
      const answer = await write.save({
        employees: codes,
        status: request.status,
        month: dateFrom.slice(0, 7),
        ...(anyway ? { accept_warnings: true } : {}),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      })
      const skipped = new Set(answer.skipped.map((skip) => skip.code))
      const nothingSaved =
        answer.blocked ||
        (answer.skipped.length > 0 && codes.every((code) => skipped.has(code)))
      if (nothingSaved) {
        // The window stays open with the reasons; it never closes as if it were saved.
        setWarnings(
          answer.warnings.length
            ? answer.warnings
            : [answer.message || 'Nothing was saved.'],
        )
        const canAccept =
          confirming &&
          !anyway &&
          (!answer.skipped.length || answer.skipped.some((skip) => skip.canAccept))
        setAnyway(canAccept)
        setStuck(!canAccept)
        return
      }
      // The list keeps what it sent for each person; what was saved here replaces it, so the
      // list behind this page says the same.
      const { unsaved } = notSaved(answer, codes)
      remember(
        codes
          .filter((code) => !unsaved.includes(code))
          .map((code) => sentConfirmationKey('month', dateFrom, code)),
        { status: request.status, saving: false },
      )
      onDone([answer.message, ...answer.warnings].filter(Boolean).join(' '))
    } catch (error) {
      // A refusal that accepting the warnings may get past; anything else stays a refusal. One
      // that comes even with the warnings accepted is final. A lost connection can be tried again.
      const refusal =
        error instanceof ApiError && (error.status === 409 || error.status === 422)
      if (refusal && confirming && !anyway) setAnyway(true)
      else if (refusal && anyway) setStuck(true)
    }
  }

  return (
    <Dialog
      title={confirming ? 'Confirm pay' : 'Set to Not confirmed'}
      banded
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <CheckCircleIcon width={18} height={18} />
        </span>
      }
      subtitle={periodLabel}
      onClose={onClose}
      closeDisabled={write.isSaving}
      footer={
        <>
          <button
            type="button"
            data-autofocus
            disabled={write.isSaving}
            onClick={onClose}
            className={GHOST}
          >
            {stuck ? 'Close' : 'Cancel'}
          </button>
          {!stuck && (
            <button
              type="button"
              disabled={write.isSaving}
              onClick={() => void send()}
              className={SOLID}
            >
              {write.isSaving
                ? 'Saving…'
                : anyway
                  ? 'Confirm anyway'
                  : confirming
                    ? 'Yes, confirm'
                    : 'Yes, set it'}
            </button>
          )}
        </>
      }
    >
      <p className="text-text m-0 font-semibold">
        {confirming
          ? `Are you sure you want to confirm pay for ${who}?`
          : `Are you sure you want to set ${who} to Not confirmed?`}
      </p>
      <p className="m-0 break-words">
        {names.join(', ')}
        {more > 0 ? ` and ${more} more` : ''}
      </p>
      {stuck && (
        <FormMessage tone="error">
          {request.employees.length === 1
            ? 'Nothing was saved. Fix the reason below, then try again.'
            : 'Nothing was saved. Fix the reasons below, then try again.'}
        </FormMessage>
      )}
      {warnings.length > 0 && (
        <ul
          role="alert"
          className="bg-warning-bg text-warning m-0 flex max-h-40 list-none flex-col gap-1 overflow-y-auto p-3"
        >
          {warnings.map((warning, index) => (
            <li key={index}>{warning}</li>
          ))}
        </ul>
      )}
      <label className="flex flex-col gap-1">
        <span>Reason (optional)</span>
        <textarea
          rows={2}
          maxLength={MAX_TEXT}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="border-border bg-bg text-text focus:border-accent w-full rounded-lg border p-2.5 text-[0.85rem] outline-none"
        />
      </label>
      {write.error && <FormMessage tone="error">{write.error}</FormMessage>}
    </Dialog>
  )
}
