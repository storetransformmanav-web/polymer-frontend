import { ArrowLeftIcon, SpinnerIcon } from '../../components/ui/icons.tsx'
import { useSwitchUser } from '../../hooks/useSwitchUser.ts'

/**
 * The sidebar's **Switch back** button, just above the signed-in person, while an admin is
 * "logged in as" someone. In the icon rail it is the arrow alone. Nothing in an ordinary session.
 */
export function SidebarSwitchBack({ collapsed }: { collapsed: boolean }) {
  const { switched, switchBack, isSwitching, error } = useSwitchUser()
  if (!switched) return null
  const admin = switched.by.full_name || switched.by.email
  const hint = admin ? `Switch back to ${admin}` : 'Switch back'

  return (
    <div
      className={`border-border flex flex-col gap-1.5 border-t py-3 ${
        collapsed ? 'items-center px-2' : 'px-3'
      }`}
    >
      {!collapsed && admin && (
        <span className="text-text-muted truncate text-[0.72rem]" title={admin}>
          Switched by {admin}
        </span>
      )}
      <button
        type="button"
        disabled={isSwitching}
        onClick={() => void switchBack()}
        title={error ?? hint}
        aria-label={collapsed ? 'Switch back' : undefined}
        className={`bg-accent text-accent-contrast hover:bg-accent-hover inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border-none text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 ${
          collapsed ? 'w-9' : 'w-full'
        }`}
      >
        {isSwitching ? (
          <SpinnerIcon width={15} height={15} className="animate-spin" />
        ) : (
          <ArrowLeftIcon width={15} height={15} />
        )}
        {!collapsed && 'Switch back'}
      </button>
      {!collapsed && error && (
        <span role="alert" className="text-danger text-[0.72rem]">
          {error}
        </span>
      )}
    </div>
  )
}
