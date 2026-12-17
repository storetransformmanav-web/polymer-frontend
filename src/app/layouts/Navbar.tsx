import { Link } from 'react-router-dom'
import { Logo } from '../../components/ui/Logo.tsx'
import {
  ChevronsLeftIcon,
  LogoutIcon,
  ShieldCheckIcon,
} from '../../components/ui/icons.tsx'
import { useAuth } from '../../hooks/useAuth.ts'
import { useMediaQuery } from '../../hooks/useMediaQuery.ts'
import { useSidebarCollapsed } from '../../hooks/useSidebarCollapsed.ts'
import { useVisibleNavEntries } from '../../hooks/useAccess.ts'
import { isNavGroup } from '../router/navigation.ts'
import { initials, useCurrentUser } from './currentUser.ts'
import { NavAccordion } from './NavAccordion.tsx'
import { NavGroupFlyout } from './NavGroupFlyout.tsx'
import { NavItemLink } from './NavItemLink.tsx'
import { SidebarSwitchBack } from './SidebarSwitchBack.tsx'

/**
 * Primary left-hand navigation. Collapses to icons-only (persisted via
 * `useSidebarCollapsed`) for a denser layout on smaller screens or by
 * user preference.
 */
export function Navbar() {
  const [preferCollapsed, setCollapsed] = useSidebarCollapsed()
  // Phones always get the icon rail — a 232px sidebar would leave no room for
  // content — so the saved preference only applies from tablet width up.
  const isWide = useMediaQuery('(min-width: 768px)')
  const collapsed = preferCollapsed || !isWide
  const { logout } = useAuth()
  const currentUser = useCurrentUser()
  const entries = useVisibleNavEntries()

  return (
    <nav
      className={`border-border bg-surface sticky top-0 flex h-svh flex-shrink-0 flex-col border-r transition-[width] duration-[180ms] ease-in-out ${
        collapsed ? 'w-[72px]' : 'w-[232px]'
      }`}
    >
      <div
        className={`border-border flex h-16 items-center gap-2 border-b ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {!collapsed && <Logo />}
        <button
          type="button"
          className={`border-border bg-bg text-text-muted hover:text-accent hover:border-accent h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
            isWide ? 'inline-flex' : 'hidden'
          }`}
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <ChevronsLeftIcon className={collapsed ? 'rotate-180' : ''} />
        </button>
      </div>

      <ul className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {entries.map((entry) =>
          isNavGroup(entry) ? (
            <li key={entry.label}>
              {/* In the icon rail a group is one icon that opens a card of its pages. */}
              {collapsed ? (
                <NavGroupFlyout group={entry} />
              ) : (
                <NavAccordion group={entry} />
              )}
            </li>
          ) : (
            <li key={entry.to}>
              <NavItemLink item={entry} collapsed={collapsed} />
            </li>
          ),
        )}
      </ul>

      <SidebarSwitchBack collapsed={collapsed} />

      <div
        className={`border-border flex items-center gap-2 border-t py-3.5 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {!collapsed && (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="bg-accent text-accent-contrast ring-accent-tint border-bg flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-[0.82rem] font-bold ring-2">
              {initials(currentUser.name)}
            </span>
            <span aria-hidden="true" className="bg-border w-px shrink-0 self-stretch" />
            <span className="flex min-w-0 flex-col items-start gap-0.5">
              <span className="text-text max-w-full truncate text-sm leading-tight font-bold">
                {currentUser.name}
              </span>
              <span
                className="text-text-muted max-w-full truncate text-[0.72rem] leading-tight"
                title={currentUser.email}
              >
                {currentUser.email}
              </span>
              {currentUser.role && (
                <span className="bg-accent-tint text-accent mt-0.5 inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[0.62rem] font-bold tracking-wide uppercase">
                  <ShieldCheckIcon width={11} height={11} className="shrink-0" />
                  <span className="truncate">{currentUser.role.replace(/_/g, ' ')}</span>
                </span>
              )}
            </span>
          </div>
        )}
        <Link
          to="/login"
          onClick={logout}
          className="bg-border/40 text-text-muted hover:text-danger hover:bg-danger-bg flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
          title="Log out"
          aria-label="Log out"
        >
          <LogoutIcon />
        </Link>
      </div>
    </nav>
  )
}
