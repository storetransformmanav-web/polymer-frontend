import { useAuth } from '../../../hooks/useAuth.ts'
import { useIsAdminOrHr } from '../../../hooks/useAccess.ts'
import { useState, type ReactNode } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { readCellRequest } from '../../../lib/api/attendanceRequests.ts'
import { ColumnsMenu } from '../../../components/ui/ColumnsMenu.tsx'
import {
  DetailsHeader,
  HeaderChip,
  HeaderTile,
} from '../../../components/ui/DetailsHeader.tsx'
import { InAppBar } from '../../../components/ui/AppBarSlot.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import {
  CalendarIcon,
  TagIcon,
  UserCogIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import type { AttendanceEmployee, AttendanceItem } from '../../../lib/api/endpoints.ts'
import { initials } from '../../../lib/format.ts'
import {
  AddCheckOutButton,
  RequestHoursButton,
  todayText,
} from '../../timeRequests/index.ts'
import { toAttendanceParams, useEmployeeAttendance } from '../hooks/useAttendance.ts'
import { EmployeeAttendanceExport } from './AttendanceExport.tsx'
import { useAttendanceColumns } from '../hooks/useAttendanceColumns.ts'
import { ATTENDANCE_COLUMNS } from '../utils/columns.ts'
import { employeeName } from '../utils/employee.ts'
import { formatDay } from '../utils/format.ts'
import { hasCheckOut, needsAttention } from '../utils/missing.ts'
import { AttendanceKpis } from './AttendanceKpis.tsx'
import { AttendanceList } from './AttendanceList.tsx'
import { AttendanceToolbar } from './AttendanceToolbar.tsx'

const isPending = (item: AttendanceItem) => readCellRequest(item)?.status === 'pending'

/** What the check out window starts from: the day's check in and a break never ended. */
function checkOutDay(item: AttendanceItem) {
  const open = item.breaks?.find((pause) => pause.break_in_time && !pause.break_out_time)
  return {
    workDate: item.work_date,
    checkIn: item.check_in_time ?? item.check_in_at?.slice(11, 16) ?? '',
    openBreak: open?.break_in_time ?? '',
  }
}

interface AttendanceDetailsViewProps {
  /** CRM user id or employee ID. */
  employeeId: string
  /** The month it was opened from, `YYYY-MM`. */
  month: string
  /** The grid's row, to draw the header before the days arrive. */
  preview: AttendanceEmployee | null
  /** Left out when this is the whole page (someone's own attendance): there is no list. */
  onBack?: () => void
  /** Puts the page's Refresh button in the top bar — for when this view is the whole page. */
  refreshInBar?: boolean
  /** False while the view is mounted but hidden, so its Export leaves the top bar. */
  exportInBar?: boolean
  /** Extra buttons in the date row, before the Columns menu (the page's Manual requests button). */
  extraActions?: ReactNode
}

/**
 * One employee's attendance (`GET /hr/attendance?employee=`): who they are, the range's figures, and
 * a row per day that opens to that day's punch timeline.
 */
export function AttendanceDetailsView({
  employeeId,
  month,
  preview,
  onBack,
  refreshInBar = false,
  exportInBar = true,
  extraActions,
}: AttendanceDetailsViewProps) {
  const attendance = useEmployeeAttendance(employeeId, month)
  const columnChoice = useAttendanceColumns()
  const { user } = useAuth()
  const canReview = useIsAdminOrHr()
  // Check out requests sent from here, by day, and the backend's last message.
  const [asked, setAsked] = useState<ReadonlyMap<string, string>>(new Map())
  const [sent, setSent] = useState('')
  const { filters, paging } = attendance

  const employee = preview ?? attendance.items[0]?.employee ?? null
  const name = employeeName(employee)
  const role = employee?.role_label ?? employee?.role
  // Your own days: ask for hours yourself. Someone else's (HR, administrators): enter them for that
  // person — the backend approves those at once. Anyone else gets no button.
  const isOwn = !!user && (employeeId === user.id || employee?.user_id === user.id)
  const forRef = employee?.employee_code || employeeId
  const requestFor = isOwn
    ? undefined
    : canReview
      ? ({ mode: 'fixed', ref: forRef, name } as const)
      : null

  return (
    <div className="flex flex-col gap-4 lg:min-h-full">
      {refreshInBar && (
        <HeaderRefresh refreshing={attendance.isFetching} onRefresh={attendance.retry} />
      )}
      {exportInBar && employeeId && !attendance.rangeProblem && (
        <InAppBar>
          <EmployeeAttendanceExport params={toAttendanceParams(employeeId, filters)} />
        </InAppBar>
      )}
      {sent && <FormMessage tone="success">{sent}</FormMessage>}
      {/* Someone's own page (no list to go back to) has no name header: the page is theirs. */}
      {onBack && (
        <article className="border-border bg-bg shrink-0 rounded-2xl border">
          <DetailsHeader
            visual={
              <HeaderTile>{employee?.initials || initials(name) || '?'}</HeaderTile>
            }
            title={name}
            chips={
              <>
                {employee?.employee_code && (
                  <HeaderChip icon={TagIcon} label="Employee ID">
                    {employee.employee_code}
                  </HeaderChip>
                )}
                {role && (
                  <HeaderChip icon={UserCogIcon} label="Role">
                    {role}
                  </HeaderChip>
                )}
                {employee?.position && (
                  <HeaderChip icon={UsersIcon} label="Position">
                    {employee.position}
                  </HeaderChip>
                )}
                {employee?.department && (
                  <HeaderChip icon={UsersIcon} label="Department">
                    {employee.department}
                  </HeaderChip>
                )}
                <HeaderChip icon={CalendarIcon} label="Dates shown">
                  {filters.from || filters.to
                    ? `${formatDay(filters.from)} – ${formatDay(filters.to)}`
                    : 'All time'}
                </HeaderChip>
              </>
            }
            onBack={onBack}
            className="p-4"
          />
        </article>
      )}

      <div className="shrink-0">
        <AttendanceKpis
          totals={attendance.totals}
          status={filters.status}
          onStatus={(status) => attendance.setFilters({ status })}
        />
      </div>

      <div className="shrink-0">
        <AttendanceToolbar
          filters={filters}
          month={month}
          hasFilters={attendance.hasFilters}
          rangeProblem={attendance.rangeProblem}
          onChange={attendance.setFilters}
          onReset={attendance.resetFilters}
          leading={extraActions}
          actions={
            <>
              <div className="hidden md:block">
                <ColumnsMenu
                  config={columnChoice.config}
                  labelOf={(id) => ATTENDANCE_COLUMNS[id].label}
                  onToggle={columnChoice.toggle}
                  onMove={columnChoice.move}
                  onReset={columnChoice.reset}
                />
              </div>
            </>
          }
        />
      </div>

      <section
        aria-label={`Attendance of ${name}`}
        className="border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-[26rem] lg:flex-1 lg:basis-0"
      >
        {/* Thin activity bar: results stay on screen while a refresh runs. */}
        <div
          aria-hidden="true"
          className={`bg-accent absolute inset-x-0 top-0 z-[2] h-0.5 origin-left transition-opacity duration-200 ${
            attendance.isFetching && !attendance.isPending
              ? 'animate-pulse opacity-100'
              : 'opacity-0'
          }`}
        />

        <AttendanceList
          items={attendance.items}
          columns={columnChoice.columns}
          isPending={attendance.isPending}
          error={attendance.error}
          hasFilters={attendance.hasFilters}
          isStale={attendance.isShowingPrevious}
          renderAction={
            requestFor === null
              ? undefined
              : (item) => {
                  // A past day with no check out asks for just that; any other day, for hours.
                  if (
                    !needsAttention(item.work_date, item, todayText()) ||
                    hasCheckOut(item)
                  )
                    return (
                      <RequestHoursButton
                        compact
                        workDate={item.work_date}
                        employee={requestFor}
                        onDone={attendance.retry}
                      />
                    )
                  if (asked.has(item.work_date) || isPending(item)) return null
                  return (
                    <AddCheckOutButton
                      day={checkOutDay(item)}
                      employee={requestFor && { ref: forRef, name }}
                      ownRef={requestFor ? undefined : forRef}
                      onDone={(message, endTime, approved) => {
                        setSent(message || (approved ? 'Saved.' : 'Request sent.'))
                        if (!approved)
                          setAsked((current) =>
                            new Map(current).set(item.work_date, endTime),
                          )
                        attendance.retry()
                      }}
                    />
                  )
                }
          }
          asked={asked}
          onRetry={attendance.retry}
          onClearFilters={attendance.resetFilters}
        />

        {paging && paging.total > 0 && (
          <PaginationFooter
            page={paging.page}
            pageSize={filters.pageSize}
            total={paging.total}
            totalPages={paging.totalPages}
            onPageChange={(page) => attendance.setFilters({ page })}
            onPageSizeChange={(pageSize) => attendance.setFilters({ pageSize })}
          />
        )}
      </section>
    </div>
  )
}
