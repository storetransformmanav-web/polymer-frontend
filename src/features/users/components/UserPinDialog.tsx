import { useId, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  LockIcon,
  MailIcon,
  ShieldCheckIcon,
  SpinnerIcon,
} from '../../../components/ui/icons.tsx'
import { OtpInput } from '../../../components/ui/OtpInput.tsx'
import { PinFields } from '../../../components/ui/PinFields.tsx'
import type { PinAction } from '../../../lib/api/endpoints.ts'
import { useSecurityPin, type ViewedPin } from '../../profile/index.ts'

const BUTTON =
  'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 text-[0.85rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const PRIMARY = `${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`
const SECONDARY = `${BUTTON} border-border bg-bg text-text hover:border-accent`

/** The reason's length limits, and the PIN's and the code's lengths (the backend's rules). */
const REASON_MIN = 5
const REASON_MAX = 300
const PIN_LENGTH = 4
const CODE_LENGTH = 6

export interface PinAccess {
  /** The backend also wants the emailed code (HR); administrators answer with the reason alone. */
  codeRequired: boolean
  /** The backend wants a reason (5–300 characters). */
  reasonRequired: boolean
}

interface UserPinDialogProps {
  action: PinAction
  userId: string
  userName: string
  access: PinAccess
  onClose: () => void
  /** View: the backend answered the PIN. It is shown for its own `show_seconds` and never stored. */
  onViewed: (viewed: ViewedPin) => void
  /** Change: the new PIN was set (the backend's message, if any). */
  onChanged: (message: string) => void
}

const allDigits = (text: string, length: number) =>
  text.length === length && /^\d+$/.test(text)

/**
 * View or change **another person's** security PIN, as the backend's `access` flags say. An
 * administrator gives a reason; HR first has a code emailed (`POST /hr/pin/request`) and gives it
 * too. View sends `POST /hr/pin/verify` `{ action: 'view', user_id, reason, code? }` and shows
 * `result.pin` for `result.show_seconds`; Change sends `{ action: 'change', user_id, new_pin,
 * confirm_pin, reason, code? }`. A refusal (wrong code 400, not allowed 404, invalid 422, too many
 * tries 429) shows the backend's own message and keeps what was typed. Never retried.
 */
export function UserPinDialog({
  action,
  userId,
  userName,
  access,
  onClose,
  onViewed,
  onChanged,
}: UserPinDialogProps) {
  const pin = useSecurityPin()
  const queryClient = useQueryClient()
  const formId = useId()
  // With a code to send, the window starts by sending it; otherwise it starts at the form.
  const [sent, setSent] = useState(!access.codeRequired)
  const [reason, setReason] = useState('')
  const [code, setCode] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const busy = pin.isRequesting || pin.isVerifying
  const change = action === 'change'

  const reasonText = reason.trim()
  const reasonWanted = access.reasonRequired || reasonText !== ''
  const reasonProblem =
    reasonWanted && (reasonText.length < REASON_MIN || reasonText.length > REASON_MAX)
      ? `Give a reason of ${REASON_MIN} to ${REASON_MAX} characters.`
      : null

  async function sendCode() {
    if (pin.isRequesting) return
    try {
      await pin.requestCode({ action, user_id: userId })
      pin.clearVerifyError()
      setSent(true)
    } catch {
      // The backend's message is shown in the window.
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (!sent) return void sendCode()
    if (reasonProblem) return setProblem(reasonProblem)
    if (access.codeRequired && !allDigits(code, CODE_LENGTH)) {
      return setProblem('Enter the code from the email.')
    }
    if (change) {
      if (!allDigits(newPin, PIN_LENGTH) || !allDigits(confirmPin, PIN_LENGTH)) {
        return setProblem(`The PIN must be exactly ${PIN_LENGTH} digits.`)
      }
      if (newPin !== confirmPin) return setProblem("The two PINs don't match.")
    }
    setProblem(null)
    try {
      const result = await pin.verifyCode({
        action,
        user_id: userId,
        ...(reasonText ? { reason: reasonText } : {}),
        ...(access.codeRequired ? { code: code.trim() } : {}),
        ...(change ? { new_pin: newPin, confirm_pin: confirmPin } : {}),
      })
      if (change) {
        void queryClient.invalidateQueries({ queryKey: ['user-details'] })
        onChanged(result.message)
        return
      }
      if (!result.pin) {
        setProblem(`The server did not send a PIN. ${result.message}`.trim())
        return
      }
      onViewed({
        pin: result.pin,
        hideAt:
          result.showSeconds === null ? null : Date.now() + result.showSeconds * 1000,
        changeRequired: result.changeRequired,
      })
    } catch {
      // The backend's message is shown in the window.
    }
  }

  const error = problem ?? pin.verifyError ?? pin.requestError
  const label = change ? 'Change PIN' : 'View PIN'

  return (
    <Dialog
      title={change ? 'Change security PIN' : 'View security PIN'}
      role="dialog"
      banded
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <LockIcon width={18} height={18} />
        </span>
      }
      subtitle={userName}
      onClose={onClose}
      closeDisabled={busy}
      footer={
        <>
          <button type="button" disabled={busy} onClick={onClose} className={SECONDARY}>
            Cancel
          </button>
          <button
            type="submit"
            form={formId}
            data-autofocus
            disabled={busy}
            className={PRIMARY}
          >
            {busy ? (
              <SpinnerIcon width={15} height={15} className="animate-spin" />
            ) : sent ? (
              <ShieldCheckIcon width={15} height={15} />
            ) : (
              <MailIcon width={15} height={15} />
            )}
            {!sent
              ? pin.isRequesting
                ? 'Sending…'
                : 'Send code'
              : pin.isVerifying
                ? 'Working…'
                : label}
          </button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-3"
      >
        {!sent ? (
          <p className="m-0">A verification code will be emailed to confirm it is you.</p>
        ) : (
          <>
            <label className="text-text flex flex-col gap-1 text-[0.8rem] font-semibold">
              Reason{access.reasonRequired ? '' : ' (optional)'}
              <textarea
                rows={2}
                maxLength={REASON_MAX}
                value={reason}
                disabled={busy}
                aria-invalid={problem === reasonProblem && problem ? true : undefined}
                onChange={(event) => {
                  setReason(event.target.value)
                  setProblem(null)
                  pin.clearVerifyError()
                }}
                className="border-border-strong bg-surface text-text focus:border-accent rounded-lg border px-3 py-2 text-[0.85rem] font-normal outline-none"
              />
              <span className="text-text-muted text-[0.72rem] font-normal">
                {reasonText.length}/{REASON_MAX}
              </span>
            </label>

            {access.codeRequired && (
              <div className="flex flex-col gap-1">
                <span className="text-text text-[0.8rem] font-semibold">
                  Verification code
                </span>
                <OtpInput
                  label="Verification code"
                  length={CODE_LENGTH}
                  independent
                  value={code}
                  disabled={busy}
                  invalid={Boolean(pin.verifyError)}
                  onChange={(value) => {
                    setCode(value)
                    setProblem(null)
                    pin.clearVerifyError()
                  }}
                />
              </div>
            )}

            {change && (
              <PinFields
                id={`${formId}-new-pin`}
                length={PIN_LENGTH}
                fixedLength
                onLengthChange={() => {}}
                pin={newPin}
                onPinChange={(value) => {
                  setNewPin(value)
                  setProblem(null)
                  pin.clearVerifyError()
                }}
                confirm={confirmPin}
                onConfirmChange={(value) => {
                  setConfirmPin(value)
                  setProblem(null)
                  pin.clearVerifyError()
                }}
                disabled={busy}
              />
            )}
          </>
        )}
        {error && <FormMessage tone="error">{error}</FormMessage>}
      </form>
    </Dialog>
  )
}
