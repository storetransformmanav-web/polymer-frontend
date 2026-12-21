import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { shopLabel, shopValue } from '../../../app/store/shopSlice.ts'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { OpenTabsBar } from '../../../components/ui/OpenTabsBar.tsx'
import { PlusIcon, UsersIcon } from '../../../components/ui/icons.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { useAccess, useIsHr } from '../../../hooks/useAccess.ts'
import { useShops } from '../../../hooks/useShops.ts'
import type { UserCreateBody, UserItem } from '../../../lib/api/endpoints.ts'
import { ConfirmCancelDialog } from '../../../components/ui/ConfirmCancelDialog.tsx'
import { StaffImport } from '../components/StaffImport.tsx'
import { SwitchUserDialog } from '../components/SwitchUserDialog.tsx'
import { UserTypeTabs } from '../components/UserTypeTabs.tsx'
import { UserCreateView } from '../components/UserCreateView.tsx'
import { UserDetailsView } from '../components/UserDetailsView.tsx'
import {
  UserUpdateDialog,
  type UserUpdateRequest,
} from '../components/UserUpdateDialog.tsx'
import { UserDeleteDialog, type UserToDelete } from '../components/UserDeleteDialog.tsx'
import { UsersKpis } from '../components/UsersKpis.tsx'
import { UsersList } from '../components/UsersList.tsx'
import { UsersToolbar } from '../components/UsersToolbar.tsx'
import { WelcomeEmailsNotice } from '../components/WelcomeEmailsNotice.tsx'
import { useCreateUser } from '../hooks/useCreateUser.ts'
import { useRoles } from '../hooks/useRoles.ts'
import { useUserDetails } from '../hooks/useUserDetails.ts'
import { useUserTabs } from '../hooks/useUserTabs.ts'
import { useUsers } from '../hooks/useUsers.ts'
import { userName } from '../utils/format.ts'

/** How long the "user added" confirmation stays on screen. */
const NOTICE_MS = 8000

const LIST_PATH = '/users'
const NEW_PATH = '/users/new'
// The tab of the form being filled in (not a user id).
const NEW_TAB = '__new-user__'
const detailsPath = (id: string) => `${LIST_PATH}/${encodeURIComponent(id)}`

/**
 * Users: the CRM's staff accounts, with search, filters (status, role), paging, one user's
 * details at `/users/:id` (View button — in place of the list, like a product's, with a tab
 * per opened user) and an "Add user" form that opens in place of the list at `/users/new` —
 * like "Add product", as a tab of its own that keeps what was typed while you look at the list. Data comes from
 * TanStack Query (see useUsers), so revisiting a page or filter is instant and a new user
 * appears as soon as the list refetches.
 */
export function UsersPage() {
  const isHr = useIsHr()
  const roles = useRoles()
  // An `hr` user sees only the roles they may manage (Driver, Office, Warehouse Staff).
  const roleNames = useMemo(() => roles.roles.map((role) => role.name), [roles.roles])
  const users = useUsers(isHr ? roleNames : null)
  // A guard on top of the request: an `hr` user never sees a row of another role.
  const shownItems = useMemo(
    () =>
      isHr ? users.items.filter((item) => roleNames.includes(item.role)) : users.items,
    [isHr, roleNames, users.items],
  )
  const { shops } = useShops()
  const createUser = useCreateUser()
  const userTabs = useUserTabs()
  const navigate = useNavigate()
  const { '*': splat } = useParams()
  const { filters, data } = users
  const { clearError } = createUser
  const { openTab } = userTabs

  // `/users/<id>` → the user whose details show; `/users` and `/users/new` → none.
  const first = splat ? splat.split('/')[0] : ''
  const activeId = first && first !== 'new' ? first : null
  const activeRow = activeId
    ? (users.items.find((item) => item.id === activeId) ?? null)
    : null
  const details = useUserDetails(activeId, activeRow)
  const known = details.user ?? activeRow
  const knownName = known ? userName(known) : null
  const knownEmail = known?.email ?? null

  // Every opened user gets a tab — also one reached by a bare URL, labelled once it loads.
  useEffect(() => {
    if (activeId) openTab({ id: activeId, name: knownName, email: knownEmail })
  }, [activeId, knownName, knownEmail, openTab])

  // The form is open — it stays mounted, with what was typed, while the list is shown. It starts
  // open when the page is reached at /users/new directly (a reload, a link).
  const [adding, setAdding] = useState(splat === 'new')
  const [dirty, setDirty] = useState(false)
  const [confirmingClose, setConfirmingClose] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  // The user a trash button asked to delete (the dialog confirms).
  const [deleting, setDeleting] = useState<UserToDelete | null>(null)
  const closeDelete = useCallback(() => setDeleting(null), [])
  // The user an admin's switch button was pressed for (the dialog asks).
  const [switching, setSwitching] = useState<UserItem | null>(null)
  // A role or status chosen in a row, waiting for "Yes, update".
  const [changing, setChanging] = useState<{
    user: UserItem
    request: UserUpdateRequest
  } | null>(null)
  const { canManage } = useAccess('users')
  // The form is on screen (at /users/new); anywhere else it is only kept.
  const creatingRoute = splat === 'new'
  // Also drawn while the address is /users/new, e.g. after the browser's Back button.
  const formOpen = adding || creatingRoute

  const shopNames = useMemo(
    () => Object.fromEntries(shops.map((shop) => [shopValue(shop), shopLabel(shop)])),
    [shops],
  )

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  const openForm = useCallback(() => {
    clearError()
    setNotice(null)
    setAdding(true)
    navigate(NEW_PATH)
  }, [clearError, navigate])

  /** Close the form for good and go back to the list. */
  const closeForm = useCallback(() => {
    clearError()
    setConfirmingClose(false)
    setAdding(false)
    setDirty(false)
    navigate(LIST_PATH)
  }, [clearError, navigate])

  /** Back / Cancel / the tab's ✕: ask first when something was entered. */
  const requestClose = useCallback(() => {
    if (dirty) setConfirmingClose(true)
    else closeForm()
  }, [dirty, closeForm])

  async function handleCreate(body: UserCreateBody) {
    const user = await createUser.create(body)
    closeForm()
    setNotice(`${userName(user)} (${user.email}) was added. They can now sign in.`)
    // Back to the first page: that's where the list is refetched.
    users.setFilters({ page: 1 })
  }

  function openUser(user: UserItem) {
    userTabs.openTab({ id: user.id, name: userName(user), email: user.email })
    navigate(detailsPath(user.id))
  }

  function closeUserTab(id: string) {
    const index = userTabs.tabs.findIndex((tab) => tab.id === id)
    const neighbour = userTabs.tabs[index + 1] ?? userTabs.tabs[index - 1]
    userTabs.closeTab(id)
    if (id === activeId) navigate(neighbour ? detailsPath(neighbour.id) : LIST_PATH)
  }

  /** Clear: closes every opened user, and the New user form (asking first if it has text). */
  function clearTabs() {
    userTabs.clearTabs()
    if (activeId) navigate(LIST_PATH)
    if (formOpen) requestClose()
  }

  function handleDeleted(user: UserToDelete, message: string) {
    setDeleting(null)
    userTabs.closeTab(user.id)
    setNotice(
      `Deleted “${user.name}”. ${message || 'The account is deactivated; its activity history is kept.'}`,
    )
    // That was the last row of a later page: step back to the one before.
    if (users.items.length === 1 && filters.page > 1) {
      users.setFilters({ page: filters.page - 1 })
    }
  }

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <HeaderRefresh
        visible={!creatingRoute && !activeId}
        refreshing={users.isFetching}
        onRefresh={users.retry}
      />
      {canManage && <StaffImport visible={!creatingRoute && !activeId} />}
      {/* The figures belong to the list, so the form takes their place (kept mounted, only hidden). */}
      <div className={creatingRoute || activeId ? 'hidden' : undefined}>
        <UsersKpis
          totals={data?.totals}
          total={data?.total ?? null}
          roles={roles.roles}
          rolesLoaded={!roles.isPending && !roles.error}
        />
      </div>

      <OpenTabsBar
        tabs={[
          ...userTabs.tabs.map((tab) => ({
            id: tab.id,
            label: tab.name ?? `${tab.id.slice(0, 8)}…`,
            title: tab.email ?? undefined,
          })),
          ...(formOpen
            ? [{ id: NEW_TAB, label: 'New user', title: 'A user being added' }]
            : []),
        ]}
        activeId={creatingRoute ? NEW_TAB : activeId}
        navLabel="Open users"
        listLabel="All Users"
        kind="User"
        historyLabel="Opened users"
        icon={UsersIcon}
        onShowList={() => navigate(LIST_PATH)}
        onSelect={(id) => navigate(id === NEW_TAB ? NEW_PATH : detailsPath(id))}
        onClose={(id) => {
          if (id === NEW_TAB) requestClose()
          else closeUserTab(id)
        }}
        onClear={clearTabs}
      />

      {activeId && (
        // A user's page scrolls inside the page's own box (the page itself does not scroll).
        <div className="relative lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <UserDetailsView
            key={activeId}
            details={details}
            shopNames={shopNames}
            roles={roles.roles}
            shops={shops}
            onBack={() => navigate(LIST_PATH)}
          />
        </div>
      )}

      {notice && <FormMessage tone="success">{notice}</FormMessage>}

      {formOpen && (
        <div
          className={
            creatingRoute ? 'relative lg:min-h-0 lg:flex-1 lg:overflow-y-auto' : 'hidden'
          }
        >
          <UserCreateView
            roles={roles.roles}
            rolesError={roles.error}
            onRetryRoles={roles.retry}
            shops={shops}
            onCreate={handleCreate}
            isCreating={createUser.isCreating}
            error={createUser.error}
            onClearError={clearError}
            onBack={requestClose}
            onDirtyChange={setDirty}
          />
        </div>
      )}

      {/* Kept mounted but hidden while the form is open (display: none also removes it
          from tab order and screen readers). */}
      <div
        className={
          creatingRoute || activeId
            ? 'hidden'
            : 'flex flex-col gap-4 lg:min-h-0 lg:flex-1'
        }
      >
        <UsersToolbar
          filters={filters}
          roles={roles.roles}
          total={data?.total ?? null}
          hasFilters={users.hasFilters}
          onChange={users.setFilters}
          onReset={users.resetFilters}
          // Add user sits in the search row, to the right of Filters and Clear All.
          actions={
            <button
              type="button"
              onClick={openForm}
              className="bg-accent text-accent-contrast hover:bg-accent-hover inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border-none px-4 text-[0.85rem] font-semibold shadow-sm transition-colors"
            >
              <PlusIcon width={16} height={16} />
              Add user
            </button>
          }
        />

        <section
          aria-label="Users"
          // From `lg` the card takes the height that is left; the table scrolls inside it.
          className="border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1"
        >
          {/* Thin activity bar: results stay on screen while a refresh runs. */}
          <div
            aria-hidden="true"
            className={`bg-accent absolute inset-x-0 top-0 z-[2] h-0.5 origin-left transition-opacity duration-200 ${
              users.isFetching && !users.isPending
                ? 'animate-pulse opacity-100'
                : 'opacity-0'
            }`}
          />

          <UserTypeTabs
            totals={data?.totals}
            selected={filters.userType}
            onSelect={(userType) => users.setFilters({ userType })}
            extra={
              <WelcomeEmailsNotice
                pending={data?.totals?.welcome_pending ?? 0}
                viewing={filters.welcomePending}
                canSend={canManage}
                onView={(welcomePending) => users.setFilters({ welcomePending })}
              />
            }
          />

          <HighlightQuery query={filters.search}>
            <UsersList
              showWelcome={filters.welcomePending}
              items={shownItems}
              isPending={users.isPending}
              error={users.error}
              hasFilters={users.hasFilters}
              isStale={users.isShowingPrevious}
              shopNames={shopNames}
              onOpen={openUser}
              roles={roles.roles}
              canEdit={canManage}
              onAsk={(user, request) => {
                setNotice(null)
                setChanging({ user, request })
              }}
              onDelete={(user) => {
                setNotice(null)
                setDeleting({ id: user.id, name: userName(user), email: user.email })
              }}
              onSwitch={setSwitching}
              onRetry={users.retry}
              onClearFilters={users.resetFilters}
            />
          </HighlightQuery>

          {data && data.total > 0 && (
            <PaginationFooter
              page={data.page}
              pageSize={filters.pageSize}
              total={data.total}
              totalPages={data.total_pages}
              onPageChange={(page) => users.setFilters({ page })}
              onPageSizeChange={(pageSize) => users.setFilters({ pageSize })}
            />
          )}
        </section>
      </div>

      {changing && (
        <UserUpdateDialog
          key={`update-${changing.user.id}`}
          userId={changing.user.id}
          name={userName(changing.user)}
          request={changing.request}
          roles={roles.roles}
          onClose={() => setChanging(null)}
          onDone={(message) => {
            setNotice(message || `Updated ${userName(changing.user)}.`)
            setChanging(null)
          }}
        />
      )}

      {switching && (
        <SwitchUserDialog
          key={`switch-${switching.id}`}
          user={switching}
          onClose={() => setSwitching(null)}
        />
      )}

      {deleting && (
        <UserDeleteDialog
          key={`delete-${deleting.id}`}
          user={deleting}
          onClose={closeDelete}
          onDone={(message) => handleDeleted(deleting, message)}
        />
      )}

      {confirmingClose && (
        <ConfirmCancelDialog
          lose="what you entered for the new user"
          onConfirm={closeForm}
          onKeep={() => setConfirmingClose(false)}
        />
      )}
    </div>
  )
}
