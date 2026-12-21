import { useState } from 'react'
import { Switch } from '../../../components/ui/Switch.tsx'
import { useSwitchUser } from '../../../hooks/useSwitchUser.ts'
import type { UserDetail } from '../../../lib/api/endpoints.ts'
import { SwitchUserDialog } from './SwitchUserDialog.tsx'

/**
 * The admin's "Switch user" toggle on a user's page, shown when the backend says this user can be
 * switched to (`can_switch`); otherwise its `switch_note` says why not. Turning it on asks first,
 * with an optional reason; only "Yes, switch" sends anything. Nobody but an admin in their own
 * session sees either.
 */
export function SwitchUserControl({ user }: { user: UserDetail }) {
  const { mayOfferSwitch } = useSwitchUser()
  const [asking, setAsking] = useState(false)

  if (!mayOfferSwitch) return null
  if (!user.can_switch) {
    return user.switch_note ? (
      <span className="text-text-muted text-[0.75rem]">{user.switch_note}</span>
    ) : null
  }

  return (
    <>
      <span className="border-border bg-surface inline-flex items-center rounded-full border py-1 pr-1.5 pl-3">
        <Switch label="Switch user" checked={asking} onChange={() => setAsking(true)} />
      </span>
      {asking && <SwitchUserDialog user={user} onClose={() => setAsking(false)} />}
    </>
  )
}
