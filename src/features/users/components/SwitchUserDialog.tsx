import { useId, useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { SpinnerIcon, UsersIcon } from '../../../components/ui/icons.tsx'
import { useSwitchUser } from '../../../hooks/useSwitchUser.ts'
import type { UserItem } from '../../../lib/api/endpoints.ts'
import { userName } from '../utils/format.ts'

const REASON_MAX = 200
const BUTTON =
  'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 text-[0.85rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

/**
 * "Switch to …?" with a required reason, for the user's page and a row of the users list. Only
 * "Yes, switch" sends anything; a refusal shows the backend's message and the window stays open.
 */
export function SwitchUserDialog({
  user,
  onClose,
}: {
  user: UserItem
  onClose: () => void
}) {
  const { switchTo, isSwitching, error } = useSwitchUser()
  const [reason, setReason] = useState('')
  const reasonId = useId()
  const name = userName(user)
  const noReason = reason.trim() === ''

  return (
    <Dialog
      title={`Switch to ${name}?`}
      onClose={onClose}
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
            onClick={onClose}
            className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSwitching || noReason}
            title={noReason ? 'Enter a reason first.' : undefined}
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
      <p className="m-0">Use “Switch back” in the sidebar to return.</p>
      <div className="flex flex-col gap-1">
        <label htmlFor={reasonId} className="text-text text-[0.8rem] font-semibold">
          Reason
        </label>
        <textarea
          id={reasonId}
          rows={3}
          maxLength={REASON_MAX}
          value={reason}
          required
          aria-required="true"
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
  )
}
