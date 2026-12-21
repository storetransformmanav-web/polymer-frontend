import { ExpandableChips } from '../../../components/ui/ExpandableChips.tsx'
import { Highlight } from '../../../components/ui/Highlight.tsx'
import type { ReactNode } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
import {
  AlertTriangleIcon,
  EyeIcon,
  SearchIcon,
  TrashIcon,
  UserCogIcon,
} from '../../../components/ui/icons.tsx'
import {
  ROW_ACTION,
  ROW_ACTION_DANGER,
  ROW_ACTIONS,
  ROW_ACTION_ICON,
} from '../../../components/ui/rowActions.ts'
import { useMediaQuery } from '../../../hooks/useMediaQuery.ts'
import { useSwitchUser } from '../../../hooks/useSwitchUser.ts'
import type { Role, UserItem } from '../../../lib/api/endpoints.ts'
import { formatDate, formatDateTime, initials } from '../../../lib/format.ts'
import {
  isAdminRole,
  roleLabel,
  roleTone,
  userCreatedBy,
  userName,
} from '../utils/format.ts'
import { UserRoleCell, UserStatusCell, type AskUserUpdate } from './UserEditCells.tsx'
import { UserReminderToggle } from './UserReminderToggle.tsx'

// No alignment in the bases: the User column adds `text-left`, every other column `text-center`,
// header and cells alike, so each heading sits exactly over its values.
const TH_BASE =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-3 text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase backdrop-blur'
const TH = `${TH_BASE} text-center`
const TD_BASE = 'px-3 py-2.5 align-middle whitespace-nowrap'
const TD = `${TD_BASE} text-center`
// Wider-screen-only columns, so the table never needs sideways scrolling on laptops.
const FROM_XL = 'hidden xl:table-cell'
const FROM_2XL = 'hidden 2xl:table-cell'
const SKELETON_ROWS = 8
/** A user's name: opens their details, like the View button. */
const NAME_LINK =
  'text-text hover:text-accent focus-visible:outline-accent min-w-0 cursor-pointer self-start truncate border-none bg-transparent p-0 text-left font-semibold hover:underline focus-visible:outline-2'
/** One entry per column, in order: the classes that hide it on narrower screens. */
const SKELETON_COLUMNS = [
  '',
  '',
  '',
  '',
  '',
  FROM_XL,
  '',
  FROM_XL,
  '',
  FROM_2XL,
  FROM_2XL,
  '',
]

interface UsersListProps {
  items: UserItem[]
  isPending: boolean
  error: string | null
  hasFilters: boolean
  /** Rows belong to the previous query while the new one loads. */
  isStale: boolean
  /** Store key → display name, so a user's stores read "Polymer UK" rather than "polymer-uk". */
  shopNames: Record<string, string>
  /** The View button of a row / card: open this user's details. */
  onOpen: (user: UserItem) => void
  /** The trash button of a row / card: ask to delete this user. */
  onDelete: (user: UserItem) => void
  /** The switch button of a row / card (admins only): ask to use the app as this user. */
  onSwitch: (user: UserItem) => void
  /** Every role (the role dropdown of a row). */
  roles: Role[]
  /** Whoever may change a user's role and status; others see plain badges. */
  canEdit: boolean
  /** A role or status was chosen in a row: ask "Are you sure?" (the page holds the question). */
  onAsk: (user: UserItem, request: Parameters<AskUserUpdate>[0]) => void
  onRetry: () => void
  onClearFilters: () => void
  /** "View them" is on: each row shows its "Welcome email not sent" tag. */
  showWelcome?: boolean
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[0.75rem] font-bold"
    >
      {initials(name) || '?'}
    </span>
  )
}

interface RowActionsProps {
  user: UserItem
  name: string
  onOpen: (user: UserItem) => void
  onDelete: (user: UserItem) => void
}

/** View (opens the details page) and Delete — the same icon buttons as the other lists. */
function RowActions({ user, name, onOpen, onDelete }: RowActionsProps) {
  return (
    <span className={ROW_ACTIONS}>
      <button
        type="button"
        aria-label={`View ${name}`}
        title="View"
        onClick={() => onOpen(user)}
        className={ROW_ACTION}
      >
        <EyeIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
      </button>
      <button
        type="button"
        aria-label={`Delete ${name}`}
        title="Delete"
        onClick={() => onDelete(user)}
        className={ROW_ACTION_DANGER}
      >
        <TrashIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
      </button>
    </span>
  )
}

/** The Switch User column: greyed with the backend's reason when it can't be done. */
function SwitchButton({
  user,
  name,
  onSwitch,
}: {
  user: UserItem
  name: string
  onSwitch: (user: UserItem) => void
}) {
  if (!user.can_switch && !user.switch_note) {
    return <span className="text-text-muted">—</span>
  }
  return (
    <button
      type="button"
      aria-label={`Switch to ${name}`}
      title={user.can_switch ? `Use the app as ${name}` : (user.switch_note ?? undefined)}
      aria-disabled={user.can_switch ? undefined : true}
      onClick={() => {
        if (user.can_switch) onSwitch(user)
      }}
      className="border-border bg-bg text-text hover:border-accent hover:text-accent hover:bg-accent-tint aria-disabled:text-text-muted aria-disabled:hover:border-border aria-disabled:hover:bg-bg aria-disabled:hover:text-text-muted inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[0.78rem] font-semibold transition-colors aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
    >
      <UserCogIcon width={15} height={15} />
      Switch
    </button>
  )
}

/** "Welcome email not sent" on a user still waiting for it (`welcome_pending`). */
function WelcomeTag({ user }: { user: UserItem }) {
  if (user.welcome_pending !== true) return null
  return (
    <span className="bg-warning-bg text-warning shrink-0 rounded-md px-1.5 py-px text-[0.65rem] font-semibold whitespace-nowrap">
      Welcome email not sent
    </span>
  )
}

function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge tone={active ? 'success' : 'neutral'}>{active ? 'Active' : 'Inactive'}</Badge>
  )
}

function SignIn({ user }: { user: UserItem }) {
  return user.google_linked ? (
    <Badge tone="default">Google</Badge>
  ) : (
    <Badge tone="neutral">Email code</Badge>
  )
}

/** Admins see every store; everyone else is limited to the stores they were given. */
function Stores({
  user,
  shopNames,
}: {
  user: UserItem
  shopNames: Record<string, string>
}) {
  if (isAdminRole(user.role)) return <span className="text-text-muted">All stores</span>
  if (user.shop_keys.length === 0) return <span className="text-text-muted">None</span>

  const names = user.shop_keys.map((key) => shopNames[key] ?? key)
  return (
    <ExpandableChips values={names} chipWidth="max-w-28" label="Store access" centered />
  )
}

function LastLogin({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-text-muted">Never</span>
  return <span title={formatDateTime(value)}>{formatDate(value)}</span>
}

/** The staff number, from the user or its `employee` block. */
const employeeCode = (user: UserItem) =>
  user.employee_code || user.employee?.employee_code || ''

const dateOrDash = (value: string | null | undefined) => (value ? formatDate(value) : '—')

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-14 text-center text-[0.9rem]">
      {children}
    </div>
  )
}

const MESSAGE_BUTTON =
  'border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors'

/**
 * The results area: a sticky-header table from `md` up, stacked cards below
 * it. Handles the loading skeleton, error and empty states itself so the
 * page only passes data in.
 */
export function UsersList({
  items,
  isPending,
  error,
  hasFilters,
  isStale,
  shopNames,
  onOpen,
  onDelete,
  onSwitch,
  roles,
  canEdit,
  onAsk,
  onRetry,
  onClearFilters,
  showWelcome = false,
}: UsersListProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const { mayOfferSwitch } = useSwitchUser()
  const offerSwitch = mayOfferSwitch ? onSwitch : undefined

  if (error) {
    return (
      <Message>
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="text-text font-semibold">Couldn&apos;t load users</p>
          <p>{error}</p>
        </div>
        <button type="button" className={MESSAGE_BUTTON} onClick={onRetry}>
          Try again
        </button>
      </Message>
    )
  }

  if (!isPending && items.length === 0) {
    return (
      <Message>
        <SearchIcon width={28} height={28} />
        <div>
          <p className="text-text font-semibold">No users found</p>
          <p>
            {hasFilters
              ? 'Nothing matches the current search and filters.'
              : 'There are no users yet.'}
          </p>
        </div>
        {hasFilters && (
          <button type="button" className={MESSAGE_BUTTON} onClick={onClearFilters}>
            Clear all filters
          </button>
        )}
      </Message>
    )
  }

  const dim = isStale ? 'opacity-60' : ''

  if (!isDesktop) {
    return (
      <ul
        aria-busy={isPending || isStale}
        className={`flex flex-col gap-2.5 p-3 transition-opacity duration-150 ${dim}`}
      >
        {isPending && (
          <li role="status" className="sr-only">
            Loading users…
          </li>
        )}
        {isPending
          ? Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <li
                key={index}
                aria-hidden="true"
                className="border-border bg-surface h-24 animate-pulse rounded-xl border"
              />
            ))
          : items.map((user) => {
              const name = userName(user)
              return (
                <li
                  key={user.id}
                  className="border-border bg-bg flex items-start gap-3 rounded-xl border p-3"
                >
                  <Avatar name={name} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpen(user)}
                        className={`${NAME_LINK} text-[0.88rem]`}
                      >
                        <Highlight text={name} />
                      </button>
                      <RowActions
                        user={user}
                        name={name}
                        onOpen={onOpen}
                        onDelete={onDelete}
                      />
                    </span>
                    <span className="text-text-muted truncate text-[0.78rem]">
                      <Highlight text={user.email} />
                    </span>
                    {employeeCode(user) && (
                      <span className="text-text-muted text-[0.78rem]">
                        Employee code: {employeeCode(user)}
                      </span>
                    )}
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.82rem]">
                      <Badge tone={roleTone(user.role)}>{roleLabel(user)}</Badge>
                      <StatusBadge active={user.is_active} />
                      <SignIn user={user} />
                      {showWelcome && <WelcomeTag user={user} />}
                    </span>
                    {offerSwitch && (user.can_switch || user.switch_note) && (
                      <span className="mt-1">
                        <SwitchButton user={user} name={name} onSwitch={offerSwitch} />
                      </span>
                    )}
                    <span className="mt-1 flex items-center gap-2 text-[0.78rem]">
                      <span className="text-text-muted">Email reminders</span>
                      <UserReminderToggle user={user} name={name} />
                    </span>
                    <span className="text-text-muted mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.78rem]">
                      <Stores user={user} shopNames={shopNames} />
                      <span>
                        Last login: <LastLogin value={user.last_login_at} />
                      </span>
                    </span>
                  </div>
                </li>
              )
            })}
      </ul>
    )
  }

  return (
    <div
      aria-busy={isPending || isStale}
      className="relative max-h-[min(68svh,760px)] overflow-auto lg:max-h-none lg:min-h-0 lg:flex-1"
    >
      <table
        className={`w-full min-w-[940px] border-collapse text-[0.85rem] transition-opacity duration-150 ${dim}`}
      >
        <thead>
          <tr>
            <th className={`${TH_BASE} text-left`}>User</th>
            <th className={TH}>Employee Code</th>
            <th className={TH}>Role</th>
            <th className={TH}>Status</th>
            <th className={TH}>Email Reminders</th>
            <th className={`${TH} ${FROM_XL}`}>Phone</th>
            <th className={TH}>Stores</th>
            <th className={`${TH} ${FROM_XL}`}>Sign-in</th>
            <th className={TH}>Last Login</th>
            <th className={`${TH} ${FROM_2XL}`}>Created</th>
            <th className={`${TH} ${FROM_2XL}`}>Created by</th>
            {offerSwitch && <th className={TH}>Switch User</th>}
            <th className={`${TH} w-24`}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {isPending && (
            <tr className="sr-only">
              <td role="status">Loading users…</td>
            </tr>
          )}
          {isPending
            ? Array.from({ length: SKELETON_ROWS }, (_, row) => (
                <tr key={row} aria-hidden="true" className="border-border border-b">
                  {[...SKELETON_COLUMNS, ...(offerSwitch ? [''] : [])].map(
                    (hidden, cell) => (
                      <td key={cell} className={`${TD} ${hidden}`}>
                        <div className="bg-border/70 mx-auto h-4 w-full max-w-24 animate-pulse rounded" />
                      </td>
                    ),
                  )}
                </tr>
              ))
            : items.map((user) => {
                const name = userName(user)
                return (
                  <tr
                    key={user.id}
                    className="border-border even:bg-surface hover:bg-accent-tint/60 border-b transition-colors"
                  >
                    <td className={`${TD_BASE} text-left`}>
                      <span className="flex items-center gap-3">
                        <Avatar name={name} />
                        <span className="flex min-w-0 flex-col">
                          <span className="flex items-center gap-1.5">
                            <button
                              type="button"
                              title={name}
                              onClick={() => onOpen(user)}
                              className={`${NAME_LINK} max-w-56`}
                            >
                              <Highlight text={name} />
                            </button>
                            {/* Right after the name, only while "View them" is on. */}
                            {showWelcome && <WelcomeTag user={user} />}
                          </span>
                          <span
                            className="text-text-muted max-w-56 truncate text-[0.78rem]"
                            title={user.email}
                          >
                            <Highlight text={user.email} />
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className={`${TD} font-medium tabular-nums`}>
                      {employeeCode(user) || <span className="text-text-muted">—</span>}
                    </td>
                    <td className={TD}>
                      {canEdit ? (
                        <UserRoleCell
                          user={user}
                          roles={roles}
                          onAsk={(request) => onAsk(user, request)}
                        />
                      ) : (
                        <Badge tone={roleTone(user.role)}>{roleLabel(user)}</Badge>
                      )}
                    </td>
                    <td className={TD}>
                      {canEdit ? (
                        <UserStatusCell
                          user={user}
                          onAsk={(request) => onAsk(user, request)}
                        />
                      ) : (
                        <StatusBadge active={user.is_active} />
                      )}
                    </td>
                    <td className={TD}>
                      <UserReminderToggle user={user} name={name} />
                    </td>
                    <td className={`${TD} ${FROM_XL}`}>
                      {user.phone || <span className="text-text-muted">—</span>}
                    </td>
                    <td className={TD}>
                      <Stores user={user} shopNames={shopNames} />
                    </td>
                    <td className={`${TD} ${FROM_XL}`}>
                      <SignIn user={user} />
                    </td>
                    <td className={TD}>
                      <LastLogin value={user.last_login_at} />
                    </td>
                    <td className={`${TD} ${FROM_2XL}`}>{dateOrDash(user.created_at)}</td>
                    <td className={`${TD} ${FROM_2XL}`}>{userCreatedBy(user) || '—'}</td>
                    {offerSwitch && (
                      <td className={TD}>
                        <SwitchButton user={user} name={name} onSwitch={offerSwitch} />
                      </td>
                    )}
                    <td className={TD}>
                      <RowActions
                        user={user}
                        name={name}
                        onOpen={onOpen}
                        onDelete={onDelete}
                      />
                    </td>
                  </tr>
                )
              })}
        </tbody>
      </table>
    </div>
  )
}
