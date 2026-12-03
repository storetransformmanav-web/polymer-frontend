import { useId, useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { SpinnerIcon, UsersIcon } from '../../../components/ui/icons.tsx'
import { Switch } from '../../../components/ui/Switch.tsx'
import { useSwitchUser } from '../../../hooks/useSwitchUser.ts'
import type { UserDetail } from '../../../lib/api/endpoints.ts'
import { userName } from '../utils/format.ts'

const REASON_MAX = 200
const BUTTON =
  'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 text-[0.85rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

/**
 * The admin's "Switch user" toggle on a user's page, shown when the backend says this user can be
 * switched to (`can_switch`); otherwise its `switch_note` says why not. Turning it on asks first,
 * with an optional reason; only "Yes, switch" sends anything. Nobody but an admin in their own
 * session sees either.
 */
export function SwitchUserControl({ user }: { user: UserDetail }) {
  const { mayOfferSwitch, switchTo, isSwitching, error, clearError } = useSwitchUser()
  const [asking, setAsking] = useState(false)
  const [reason, setReason] = useState('')
  const reasonId = useId()
  const name = userName(user)

  if (!mayOfferSwitch) return null
  if (!user.can_switch) {
    return user.switch_note ? (
      <span className="text-text-muted text-[0.75rem]">{user.switch_note}</span>
    ) : null
  }

  function close() {
    setAsking(false)
    setReason('')
    clearError()
  }

  return (
    <>
      <span className="border-border bg-surface inline-flex items-center rounded-full border py-1 pr-1.5 pl-3">
        <Switch label="Switch user" checked={asking} onChange={() => setAsking(true)} />
      </span>
      {asking && (
        <Dialog
          title={`Switch to ${name}?`}
          onClose={close}
          closeDisabled={isSwitching}
          icon={
            <span
              aria-hidden="true"
              className="bg-accent-tint text-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            >
              <UsersIcon width={20} height={20} />
            </span>
          }
          footer={
            <>
              <button
                type="button"
                data-autofocus
                disabled={isSwitching}
                onClick={close}
                className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSwitching}
                onClick={() => void switchTo(user.id, reason.trim())}
                className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
              >
                {isSwitching && (
                  <SpinnerIcon width={14} height={14} className="animate-spin" />
                )}
                Yes, switch
              </button>
            </>
          }
        >
          <p className="text-text m-0 text-[0.95rem] font-semibold">
            You will use the app as {name}, with their menus and permissions.
          </p>
          <p className="m-0">Use “Switch back” at the top of the page to return.</p>
          <div className="flex flex-col gap-1">
            <label htmlFor={reasonId} className="text-text text-[0.8rem] font-semibold">
              Reason (optional)
            </label>
            <textarea
              id={reasonId}
              rows={3}
              maxLength={REASON_MAX}
              value={reason}
              disabled={isSwitching}
              onChange={(event) => setReason(event.target.value)}
              className="border-border bg-bg text-text focus:border-accent focus:outline-accent-tint w-full resize-none rounded-lg border px-2.5 py-2 text-[0.84rem] outline-none focus:outline-2"
            />
            <span className="text-text-muted text-right text-[0.7rem]">
              {reason.length}/{REASON_MAX}
            </span>
          </div>
          {error && <FormMessage tone="error">{error}</FormMessage>}
        </Dialog>
      )}
    </>
  )
}
