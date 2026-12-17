import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAppSelector } from '../../../app/store/hooks.ts'
import { DetailSkeleton } from '../../../components/ui/DetailSection.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { InAppBar } from '../../../components/ui/AppBarSlot.tsx'
import { CalendarIcon, ClockIcon } from '../../../components/ui/icons.tsx'
import { OpenTabsBar } from '../../../components/ui/OpenTabsBar.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import type { AttendanceEmployee, MonthRow } from '../../../lib/api/endpoints.ts'
import { TimeRequestsPage } from '../../timeRequests/index.ts'
import { AttendanceExport } from '../components/AttendanceExport.tsx'
import { AttendanceDetailsView } from '../components/AttendanceDetailsView.tsx'
import { MonthlyGrid } from '../components/MonthlyGrid.tsx'
import { MonthlyKpis } from '../components/MonthlyKpis.tsx'
import { MonthlyToolbar } from '../components/MonthlyToolbar.tsx'
import {
  defaultMonthlyFilters,
  toMonthlyParams,
  useMonthlyAttendance,
} from '../hooks/useMonthlyAttendance.ts'
import { employeeKey, employeeName } from '../utils/employee.ts'
import { visibleDays } from '../utils/month.ts'

const LIST_PATH = '/hrms/attendance'
const MAX_TABS = 10
const SCROLL_VIEW = 'relative flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-y-auto'

/**
 * The roles that see the whole team's grid (Admin, HR). Everyone else sees only their own days, and
 * for them the monthly team call is never made — their page asks only for their own attendance.
 * Like every role check here it only tidies the screen: the backend decides what each person may read.
 */
const TEAM_ROLES = new Set(['admin', 'hr'])
const isTeamRole = (role?: string | null) =>
  TEAM_ROLES.has(role?.trim().toLowerCase() ?? '')

const REQUESTS_SEGMENT = 'requests'
const REQUESTS_PATH = `${LIST_PATH}/${REQUESTS_SEGMENT}`
/** The id of the requests tab in the strip (never an employee's id). */
const REQUESTS_TAB = '__manual-requests'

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
  // `/hrms/attendance/requests` is the manual-hours requests, drawn in place of the attendance.
  const requestsRoute = splat === REQUESTS_SEGMENT
  const activeId = splat && splat !== 'new' && !requestsRoute ? splat : null
  const creatingRoute = splat === 'new'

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
  // The Manual requests tab stays in the strip once opened, until it is closed.
  const [requestsOpen, setRequestsOpen] = useState(requestsRoute)
  if (requestsRoute && !requestsOpen) setRequestsOpen(true)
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

  // There is no Add user form on this page any more: its old address leads back to the grid.
  if (creatingRoute) return <Navigate to={LIST_PATH} replace />

  const requestsButton = (
    <button
      type="button"
      onClick={() => navigate(REQUESTS_PATH)}
      className="border-border bg-bg text-text hover:border-accent hover:text-accent hover:bg-accent-tint inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[0.82rem] font-semibold whitespace-nowrap transition-colors"
    >
      <ClockIcon width={16} height={16} />
      {teamRole ? 'Manual requests' : 'Hours requests'}
    </button>
  )

  // The strip above the page: every opened employee and the Manual requests tab, as tabs of this
  // same page. Without an opened tab it is hidden.
  function closeRequests() {
    setRequestsOpen(false)
    if (requestsRoute) navigate(LIST_PATH)
  }
  const strip = (
    <OpenTabsBar
      tabs={[
        ...tabs.map((tab) => {
          const known =
            tab.employee ??
            rows.find((row) => employeeKey(row.employee) === tab.id)?.employee
          const label = known ? employeeName(known) : 'Employee'
          return { id: tab.id, label, title: known?.employee_code ?? label }
        }),
        ...(requestsOpen
          ? [
              {
                id: REQUESTS_TAB,
                label: teamRole ? 'Manual requests' : 'Hours requests',
                title: 'Hours requested by hand, to approve or reject',
                kind: 'Requests',
              },
            ]
          : []),
      ]}
      activeId={requestsRoute ? REQUESTS_TAB : activeId}
      navLabel="Open employees"
      listLabel={teamRole ? 'All Attendance' : 'My Attendance'}
      kind="Employee"
      historyLabel="Opened employees"
      icon={CalendarIcon}
      onShowList={() => navigate(LIST_PATH)}
      onSelect={(id) => navigate(id === REQUESTS_TAB ? REQUESTS_PATH : employeePath(id))}
      onClose={(id) => (id === REQUESTS_TAB ? closeRequests() : closeTab(id))}
      onClear={() => {
        setTabs([])
        setRequestsOpen(false)
        if (activeId || requestsRoute) navigate(LIST_PATH)
      }}
    />
  )

  // Manual hours requests, in this same page and as a tab: everyone's for HR / administrators
  // (Approve and Reject on each waiting one), their own for anyone else.
  const requestsView = (
    <div className={SCROLL_VIEW}>
      <TimeRequestsPage />
    </div>
  )

  // Not a team role: only the signed-in user's own attendance is asked for (no monthly call).
  if (!teamRole) {
    // Another employee's address leads back to their own page.
    if (activeId) return <Navigate to={LIST_PATH} replace />
    const ownId = userId ?? ''
    return (
      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
        {strip}
        {requestsRoute && requestsView}
        <div className={requestsRoute ? 'hidden' : SCROLL_VIEW}>
          <AttendanceDetailsView
            key={ownId}
            employeeId={ownId}
            month={defaultMonthlyFilters().month}
            preview={null}
            refreshInBar={!requestsRoute}
            exportInBar={!requestsRoute}
            extraActions={requestsButton}
          />
        </div>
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
    if (activeId) return <Navigate to={LIST_PATH} replace />
    const own = rows[0]?.employee ?? null
    const ownId = employeeKey(own) || userId || ''
    return (
      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
        {strip}
        {requestsRoute && requestsView}
        <div className={requestsRoute ? 'hidden' : SCROLL_VIEW}>
          <AttendanceDetailsView
            key={ownId}
            employeeId={ownId}
            month={filters.month}
            preview={own}
            refreshInBar={!requestsRoute}
            exportInBar={!requestsRoute}
            extraActions={requestsButton}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <HeaderRefresh
        visible={!activeId && !requestsRoute}
        refreshing={attendance.isFetching}
        onRefresh={attendance.retry}
      />
      {!activeId && !requestsRoute && (
        <InAppBar>
          <AttendanceExport params={toMonthlyParams(filters)} />
        </InAppBar>
      )}

      {/* The figures belong to the grid: an employee's page has its own. */}
      <div className={activeId || requestsRoute ? 'hidden' : undefined}>
        <MonthlyKpis totals={data?.totals ?? null} />
      </div>

      {strip}

      {requestsRoute && requestsView}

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
          activeId || requestsRoute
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
          actions={requestsButton}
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
    </div>
  )
}
