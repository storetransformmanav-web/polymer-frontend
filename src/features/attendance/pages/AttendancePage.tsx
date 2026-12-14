import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAppSelector } from '../../../app/store/hooks.ts'
import { ConfirmCancelDialog } from '../../../components/ui/ConfirmCancelDialog.tsx'
import { DetailSkeleton } from '../../../components/ui/DetailSection.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { CalendarIcon, PlusIcon } from '../../../components/ui/icons.tsx'
import { OpenTabsBar } from '../../../components/ui/OpenTabsBar.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { useAccess } from '../../../hooks/useAccess.ts'
import type { AttendanceEmployee, MonthRow } from '../../../lib/api/endpoints.ts'
import {
  AddUserPanel,
  UserDeleteDialog,
  userName,
  type UserToDelete,
} from '../../users/index.ts'
import { AttendanceDetailsView } from '../components/AttendanceDetailsView.tsx'
import { MonthlyGrid } from '../components/MonthlyGrid.tsx'
import { MonthlyKpis } from '../components/MonthlyKpis.tsx'
import { MonthlyToolbar } from '../components/MonthlyToolbar.tsx'
import {
  defaultMonthlyFilters,
  useMonthlyAttendance,
} from '../hooks/useMonthlyAttendance.ts'
import { employeeKey, employeeName } from '../utils/employee.ts'
import { visibleDays } from '../utils/month.ts'

const LIST_PATH = '/hrms/attendance'
const MAX_TABS = 10
const NEW_PATH = `${LIST_PATH}/new`
// The tab of the form being filled in (not a user id).
const NEW_TAB = '__new-user__'
/** How long the "user added / deleted" line stays on screen. */
const NOTICE_MS = 8000
const SCROLL_VIEW = 'relative flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-y-auto'

/**
 * The roles that see the whole team's grid (Admin, HR). Everyone else sees only their own days, and
 * for them the monthly team call is never made — their page asks only for their own attendance.
 * Like every role check here it only tidies the screen: the backend decides what each person may read.
 */
const TEAM_ROLES = new Set(['admin', 'hr'])
const isTeamRole = (role?: string | null) =>
  TEAM_ROLES.has(role?.trim().toLowerCase() ?? '')

const employeePath = (id: string) => `${LIST_PATH}/${encodeURIComponent(id)}`

/** An opened employee: a tab in the strip above the grid. */
interface EmployeeTab {
  id: string
  /** The month it was opened from: its days open on that month. */
  month: string
  employee: AttendanceEmployee | null
}

/**
 * HRMS → Attendance. **Who sees what is the backend's answer** (`scope` of
 * `GET /hr/attendance/monthly` — no role names are listed here): someone who may see the team
 * (Admin, HR) gets the month's grid — one row per member, one column per day up to today and the
 * total hours; anyone whose answer says `own` gets **their own days as the whole page** (the daily
 * list, with no grid, no tabs and no way to another person's). For the team, a member's name opens
 * their days (`GET /hr/attendance?employee=`) in this same
 * page as a tab of its own (`/hrms/attendance/<user id>`); the grid stays mounted behind it, so
 * Back finds the month, filters and page as they were.
 *
 * Someone who may manage users can also **add** one (the User Management form, opened in place at
 * `/hrms/attendance/new` as a tab) and **delete** one from a row (the same question and soft delete).
 */
export function AttendancePage() {
  const role = useAppSelector((state) => state.auth.session?.user.role)
  const userId = useAppSelector((state) => state.auth.session?.user.id)
  const teamRole = isTeamRole(role)
  // Only a team role asks for the month's grid; anyone else goes straight to their own days.
  const attendance = useMonthlyAttendance(teamRole)
  const { filters, data } = attendance
  const rows = data?.items ?? []
  const days = visibleDays(data?.days ?? [], rows)
  // A team role sees the grid unless the backend's answer says its scope is only `own`.
  const isTeam = teamRole && data?.scope !== 'own'

  const navigate = useNavigate()
  const { '*': splat } = useParams()
  const activeId = splat && splat !== 'new' ? splat : null
  const queryClient = useQueryClient()
  const { canManage } = useAccess('users')

  // The Add user form stays mounted, with what was typed, while the grid is shown.
  const creatingRoute = splat === 'new'
  const [adding, setAdding] = useState(creatingRoute)
  const formOpen = adding || creatingRoute
  const [dirty, setDirty] = useState(false)
  const [confirmingClose, setConfirmingClose] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<UserToDelete | null>(null)

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  const closeForm = () => {
    setConfirmingClose(false)
    setAdding(false)
    setDirty(false)
    navigate(LIST_PATH)
  }
  /** Back / Cancel / the tab's close: ask first when something was entered. */
  const requestClose = () => {
    if (dirty) setConfirmingClose(true)
    else closeForm()
  }
  const rereadAttendance = () =>
    void queryClient.invalidateQueries({ queryKey: ['attendance'] })

  const [tabs, setTabs] = useState<EmployeeTab[]>([])
  // A tab is opened **when the address arrives at an employee** (not whenever its tab is missing:
  // closing a tab removes it a moment before the address leaves it). This covers an address typed
  // or reloaded; a click on a name adds its tab itself, with what the row already knows.
  const [lastId, setLastId] = useState<string | null>(null)
  if (activeId !== lastId) {
    setLastId(activeId)
    if (activeId) {
      setTabs((current) =>
        current.some((tab) => tab.id === activeId)
          ? current
          : [...current, { id: activeId, month: filters.month, employee: null }].slice(
              -MAX_TABS,
            ),
      )
    }
  }
  const activeTab = tabs.find((tab) => tab.id === activeId) ?? null
  const preview =
    activeTab?.employee ??
    rows.find((row) => employeeKey(row.employee) === activeId)?.employee ??
    null

  function open(row: MonthRow) {
    const id = employeeKey(row.employee)
    const tab = { id, month: filters.month, employee: row.employee }
    setTabs((current) =>
      current.some((candidate) => candidate.id === id)
        ? current.map((candidate) => (candidate.id === id ? tab : candidate))
        : [...current, tab].slice(-MAX_TABS),
    )
    navigate(employeePath(id))
  }

  function closeTab(id: string) {
    const index = tabs.findIndex((tab) => tab.id === id)
    const neighbour = tabs[index + 1] ?? tabs[index - 1]
    setTabs((current) => current.filter((tab) => tab.id !== id))
    if (id === activeId) navigate(neighbour ? employeePath(neighbour.id) : LIST_PATH)
  }

  // The form is only for someone who may manage users.
  if (creatingRoute && !canManage) return <Navigate to={LIST_PATH} replace />

  // Not a team role: only the signed-in user's own attendance is asked for (no monthly call).
  if (!teamRole) {
    // Another employee's address leads back to their own page.
    if (activeId || creatingRoute) return <Navigate to={LIST_PATH} replace />
    const ownId = userId ?? ''
    return (
      <div className={SCROLL_VIEW}>
        <AttendanceDetailsView
          key={ownId}
          employeeId={ownId}
          month={defaultMonthlyFilters().month}
          preview={null}
          refreshInBar
        />
      </div>
    )
  }

  // Until the first answer arrives, the team page is not drawn (the backend may still say `own`).
  if (!data && attendance.isPending) {
    return (
      <div role="status" aria-label="Loading attendance">
        <DetailSkeleton />
      </div>
    )
  }

  if (data && !isTeam) {
    // Another employee's address leads back to their own page.
    if (activeId || creatingRoute) return <Navigate to={LIST_PATH} replace />
    const own = rows[0]?.employee ?? null
    const ownId = employeeKey(own) || userId || ''
    return (
      <div className={SCROLL_VIEW}>
        <AttendanceDetailsView
          key={ownId}
          employeeId={ownId}
          month={filters.month}
          preview={own}
          refreshInBar
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <HeaderRefresh
        visible={!activeId && !creatingRoute}
        refreshing={attendance.isFetching}
        onRefresh={attendance.retry}
      />

      {/* The figures belong to the grid: an employee's page has its own. */}
      <div className={activeId || creatingRoute ? 'hidden' : undefined}>
        <MonthlyKpis totals={data?.totals ?? null} />
      </div>

      <OpenTabsBar
        tabs={[
          ...tabs.map((tab) => {
            const known =
              tab.employee ??
              rows.find((row) => employeeKey(row.employee) === tab.id)?.employee
            const label = known ? employeeName(known) : 'Employee'
            return { id: tab.id, label, title: known?.employee_code ?? label }
          }),
          ...(formOpen ? [{ id: NEW_TAB, label: 'New user', kind: 'User' }] : []),
        ]}
        activeId={creatingRoute ? NEW_TAB : activeId}
        navLabel="Open employees"
        listLabel="All Attendance"
        kind="Employee"
        historyLabel="Opened employees"
        icon={CalendarIcon}
        onShowList={() => navigate(LIST_PATH)}
        onSelect={(id) => navigate(id === NEW_TAB ? NEW_PATH : employeePath(id))}
        onClose={(id) => {
          if (id === NEW_TAB) requestClose()
          else closeTab(id)
        }}
        onClear={() => {
          setTabs([])
          if (activeId) navigate(LIST_PATH)
          if (formOpen) requestClose()
        }}
      />

      {notice && <FormMessage tone="success">{notice}</FormMessage>}

      {formOpen && canManage && (
        <div className={creatingRoute ? SCROLL_VIEW : 'hidden'}>
          <AddUserPanel
            onBack={requestClose}
            onDirtyChange={setDirty}
            onAdded={(user) => {
              closeForm()
              setNotice(
                `${userName(user)} (${user.email}) was added. They can now sign in.`,
              )
              rereadAttendance()
            }}
          />
        </div>
      )}

      {activeId && (
        <div className={SCROLL_VIEW}>
          <AttendanceDetailsView
            key={`${activeId}|${activeTab?.month ?? filters.month}`}
            employeeId={activeId}
            month={activeTab?.month ?? filters.month}
            preview={preview}
            onBack={() => navigate(LIST_PATH)}
          />
        </div>
      )}

      {/* Kept mounted but hidden while an employee is open. */}
      <div
        className={
          activeId || creatingRoute
            ? 'hidden'
            : 'flex flex-col gap-4 lg:min-h-0 lg:flex-1'
        }
      >
        <MonthlyToolbar
          filters={filters}
          rows={rows}
          isTeam={isTeam}
          hasFilters={attendance.hasFilters}
          onChange={attendance.setFilters}
          onReset={attendance.resetFilters}
          actions={
            canManage && (
              <button
                type="button"
                onClick={() => {
                  setNotice(null)
                  setAdding(true)
                  navigate(NEW_PATH)
                }}
                className="bg-accent text-accent-contrast hover:bg-accent-hover inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border-none px-4 text-[0.85rem] font-semibold shadow-sm transition-colors"
              >
                <PlusIcon width={16} height={16} />
                Add user
              </button>
            )
          }
        />

        <section
          aria-label="Attendance"
          className="border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1"
        >
          {/* Thin activity bar: results stay on screen while a refresh runs. */}
          <div
            aria-hidden="true"
            className={`bg-accent absolute inset-x-0 top-0 z-[4] h-0.5 origin-left transition-opacity duration-200 ${
              attendance.isFetching && !attendance.isPending
                ? 'animate-pulse opacity-100'
                : 'opacity-0'
            }`}
          />

          <HighlightQuery query={filters.search}>
            <MonthlyGrid
              // While another month loads, the rows and their days on screen are still the old one's.
              month={data?.month ?? filters.month}
              days={days}
              rows={rows}
              sort={filters.sort}
              order={filters.order}
              isPending={attendance.isPending}
              error={attendance.error}
              hasFilters={attendance.hasFilters}
              isStale={attendance.isShowingPrevious}
              // A new column starts ascending; the same column flips direction.
              onSort={(sort) =>
                attendance.setFilters(
                  sort === filters.sort
                    ? { order: filters.order === 'asc' ? 'desc' : 'asc' }
                    : { sort, order: 'asc' },
                )
              }
              onOpen={open}
              onDelete={
                canManage
                  ? (row) => {
                      setNotice(null)
                      setDeleting({
                        id: row.employee.user_id ?? '',
                        name: employeeName(row.employee),
                        // The grid carries no email; the question names the person.
                        email: '',
                      })
                    }
                  : undefined
              }
              onRetry={attendance.retry}
              onClearFilters={attendance.resetFilters}
            />
          </HighlightQuery>

          {data && (data.total ?? rows.length) > 0 && (
            <PaginationFooter
              page={data.page ?? filters.page}
              pageSize={filters.pageSize}
              total={data.total ?? rows.length}
              totalPages={data.total_pages ?? 1}
              onPageChange={(page) => attendance.setFilters({ page })}
              onPageSizeChange={(pageSize) => attendance.setFilters({ pageSize })}
            />
          )}
        </section>
      </div>

      {deleting && (
        <UserDeleteDialog
          key={deleting.id}
          user={deleting}
          onClose={() => setDeleting(null)}
          onDone={(message) => {
            setDeleting(null)
            setTabs((current) => current.filter((tab) => tab.id !== deleting.id))
            setNotice(
              `Deleted “${deleting.name}”. ${message || 'The account is deactivated; its activity history is kept.'}`,
            )
            // That was the last row of a later page: step back to the one before.
            if (rows.length === 1 && filters.page > 1) {
              attendance.setFilters({ page: filters.page - 1 })
            }
            rereadAttendance()
          }}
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
