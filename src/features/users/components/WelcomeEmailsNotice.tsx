import { useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  ChevronRightIcon,
  MailIcon,
  SpinnerIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import type { WelcomeEmailsAnswer } from '../../../lib/api/endpoints.ts'
import { useSendWelcomeEmails } from '../hooks/useSendWelcomeEmails.ts'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

const plural = (count: number, one: string, many: string) =>
  `${count.toLocaleString('en-GB')} ${count === 1 ? one : many}`

interface WelcomeEmailsNoticeProps {
  /** `totals.welcome_pending` of the users list. */
  pending: number
  /** The list shows only the users still waiting ("View them" is on). */
  viewing: boolean
  /** The signed-in user may manage users (admin, HR): the Send button is shown. */
  canSend: boolean
  onView: (on: boolean) => void
}

/**
 * Above the users list while `totals.welcome_pending` is above 0: "{n} employees haven't received
 * their welcome email yet." with **Send welcome emails** (managers only) and **View them**
 * (`GET /users?welcome=pending`). The button asks first, then sends `POST /users/welcome-emails`
 * with `{}`; the answer's figures are shown and the list is read again.
 */
export function WelcomeEmailsNotice({
  pending,
  viewing,
  canSend,
  onView,
}: WelcomeEmailsNoticeProps) {
  const [asking, setAsking] = useState(false)
  const [result, setResult] = useState<WelcomeEmailsAnswer | null>(null)
  const { send, isSending, error, reset } = useSendWelcomeEmails()

  async function confirm() {
    try {
      setResult(await send(undefined))
      setAsking(false)
    } catch {
      // Shown in the question as `error`; it stays open.
    }
  }

  if (pending <= 0 && !result && !viewing) return null

  const resultText = result
    ? [
        `${plural(result.sent, 'welcome email', 'welcome emails')} sent`,
        result.failed > 0 ? `${result.failed.toLocaleString('en-GB')} failed` : '',
        result.skipped > 0 ? `${result.skipped.toLocaleString('en-GB')} skipped` : '',
        result.remaining > 0
          ? `${result.remaining.toLocaleString('en-GB')} still waiting: press again`
          : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : ''
  // Each person's reason (failed or skipped), as the result's hover text.
  const reasons = (result?.people ?? [])
    .filter((person) => person.reason)
    .map((person) => `${person.name || person.email}: ${person.reason}`)
    .join('\n')

  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      {result && (
        <span
          role="status"
          title={reasons || undefined}
          className={`rounded-md px-2 py-1 text-[0.76rem] font-semibold ${
            result.failed > 0 ? 'bg-danger-bg text-danger' : 'bg-accent-tint text-accent'
          }`}
        >
          {resultText}
        </span>
      )}

      {(pending > 0 || viewing) && (
        <div className="border-warning/40 bg-warning-bg flex h-10 items-center gap-3 rounded-lg border px-3.5">
          <UsersIcon width={17} height={17} className="text-warning shrink-0" />
          <span className="text-text text-[0.85rem] font-semibold whitespace-nowrap">
            {pending > 0
              ? `${plural(pending, 'employee hasn’t', 'employees haven’t')} received their welcome email yet.`
              : 'Every employee has received their welcome email.'}
          </span>
          <button
            type="button"
            aria-pressed={viewing}
            onClick={() => onView(!viewing)}
            className="text-accent inline-flex cursor-pointer items-center gap-1 border-none bg-transparent p-0 text-[0.85rem] font-semibold whitespace-nowrap hover:underline"
          >
            {viewing ? 'Show all users' : 'View them'}
            <ChevronRightIcon width={14} height={14} />
          </button>
        </div>
      )}
      {canSend && pending > 0 && (
        <button
          type="button"
          onClick={() => {
            reset()
            setResult(null)
            setAsking(true)
          }}
          className="bg-accent text-accent-contrast hover:bg-accent-hover inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border-none px-4 text-[0.85rem] font-semibold whitespace-nowrap shadow-sm transition-colors"
        >
          <MailIcon width={16} height={16} />
          Send welcome emails
        </button>
      )}

      {asking && (
        <Dialog
          title="Send welcome emails?"
          role="alertdialog"
          onClose={() => setAsking(false)}
          closeDisabled={isSending}
          footer={
            <>
              <button
                type="button"
                data-autofocus
                disabled={isSending}
                onClick={() => setAsking(false)}
                className={`${BUTTON} border-border bg-bg text-text hover:border-accent h-10 px-4`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSending}
                onClick={() => void confirm()}
                className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover h-10 border-transparent px-4`}
              >
                {isSending && (
                  <SpinnerIcon width={14} height={14} className="animate-spin" />
                )}
                Yes, send
              </button>
            </>
          }
        >
          <p className="text-text m-0 text-[0.95rem] font-semibold">
            Send the welcome email to {plural(pending, 'employee', 'employees')}?
          </p>
          {error && <FormMessage tone="error">{error}</FormMessage>}
        </Dialog>
      )}
    </div>
  )
}
