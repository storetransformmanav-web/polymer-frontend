import { SpinnerIcon, UsersIcon } from '../../components/ui/icons.tsx'
import { Switch } from '../../components/ui/Switch.tsx'
import { useSwitchUser } from '../../hooks/useSwitchUser.ts'
import { formatDateTimeAmPm } from '../../lib/format.ts'

/**
 * The bar on every page while an admin is "logged in as" someone: whose account this is, which
 * admin is behind it and until when, and the **Switch back** toggle (on while switched; turning it
 * off returns to the admin). Nothing at all in an ordinary session.
 */
export function SwitchedUserBar() {
  const { switched, switchBack, isSwitching, error } = useSwitchUser()
  if (!switched) return null
  const { user, by } = switched
  const name = user.full_name || user.email || 'this user'
  const admin = by.full_name || by.email

  return (
    <div
      role="region"
      aria-label="Switched user"
      className="bg-warning-bg border-border text-text flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-b px-3 py-2 text-[0.82rem] sm:px-6"
    >
      <span className="flex min-w-0 items-center gap-2">
        <UsersIcon width={16} height={16} className="shrink-0" />
        <span>
          You are viewing as <strong>{name}</strong>
          {(admin || by.expires_at) && (
            <span className="text-text-muted">
              {admin && ` · Switched by ${admin}`}
              {by.expires_at && ` · Until ${formatDateTimeAmPm(by.expires_at)}`}
            </span>
          )}
        </span>
      </span>
      <span className="border-border bg-bg inline-flex items-center gap-2 rounded-full border py-1 pr-1.5 pl-3">
        {isSwitching && <SpinnerIcon width={14} height={14} className="animate-spin" />}
        <Switch
          label="Switch back"
          checked={!isSwitching}
          disabled={isSwitching}
          onChange={() => void switchBack()}
        />
      </span>
      {error && (
        <span role="alert" className="text-danger w-full text-center">
          {error}
        </span>
      )}
    </div>
  )
}
