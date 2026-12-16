import { Fragment, useState, type ReactNode } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
import {
  ActivityIcon,
  AlertTriangleIcon,
  CheckIcon,
  ClockIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  SearchIcon,
} from '../../../components/ui/icons.tsx'
import { useMediaQuery } from '../../../hooks/useMediaQuery.ts'
import { readCellRequest } from '../../../lib/api/attendanceRequests.ts'
import type { AttendanceItem } from '../../../lib/api/endpoints.ts'
import { timeText, todayText } from '../../timeRequests/index.ts'
import { hasCheckOut, needsAttention } from '../utils/missing.ts'
import {
  ATTENDANCE_CHEVRON_COLUMN_REM,
  attendanceTableMinWidthRem,
  type AttendanceColumnDef,
} from '../utils/columns.ts'
import {
  formatClock,
  formatDay,
  formatDayLongName,
  formatMinutes,
  humanize,
  tagTone,
} from '../utils/format.ts'
import { dayStatus } from '../utils/dayStatus.ts'

const TH_BASE =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3.5 py-3 text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase backdrop-blur'
const TH = `${TH_BASE} text-left`
const TH_CENTER = `${TH_BASE} text-center`
const TH_RIGHT = `${TH_BASE} text-right`
const TD = 'px-3.5 py-2.5 whitespace-nowrap overflow-hidden text-ellipsis'
const SKELETON_ROWS = 8
/** The fixed last column (Request hours), in rem. */
const ACTION_COLUMN_REM = 9.5
const MESSAGE_BUTTON =
  'border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors'

const rowKey = (item: AttendanceItem) =>
  `${item.employee?.user_id ?? 'me'}|${item.work_date}`

interface AttendanceListProps {
  items: AttendanceItem[]
  /** The columns to draw (the Columns menu's choice), in order, after the opening chevron. */
  columns: AttendanceColumnDef[]
  isPending: boolean
  error: string | null
  hasFilters: boolean
  /** Rows belong to the previous query while the new one loads. */
  isStale: boolean
  /** A last **Action** column (Request hours) — what a row's button is; left out when not given. */
  renderAction?: (item: AttendanceItem) => ReactNode
  /** Check out times sent from this page and waiting for approval, by day. */
  asked?: ReadonlyMap<string, string>
  onRetry: () => void
  onClearFilters: () => void
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-14 text-center text-[0.9rem]">
      {children}
    </div>
  )
}

/** The check out being waited for on a day with none: from the answer, else sent from here. */
function waitingFor(item: AttendanceItem, asked?: ReadonlyMap<string, string>): string {
  if (hasCheckOut(item)) return ''
  const request = readCellRequest(item)
  if (request?.status === 'pending') return request.endTime || 'requested'
  return asked?.get(item.work_date) ?? ''
}

const isMissing = (item: AttendanceItem, asked?: ReadonlyMap<string, string>) =>
  needsAttention(item.work_date, item, todayText()) && !waitingFor(item, asked)

function StatusPill({ item, waiting }: { item: AttendanceItem; waiting?: boolean }) {
  const { tone, label } = waiting
    ? { tone: 'neutral' as const, label: 'Waiting for approval' }
    : dayStatus(item)
  return (
    <Badge tone={tone} className="min-w-32 px-2.5">
      {label}
    </Badge>
  )
}

/** One badge for each of the day's tags, as the backend sends them. */
function TagBadges({ tags }: { tags: string[] }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      {tags.map((tag) => (
        <Badge key={tag} tone={tagTone(tag)}>
          {humanize(tag)}
        </Badge>
      ))}
    </span>
  )
}

// A day with overtime is marked out: a blue tint and a blue edge at the left.
const OVERTIME_ROW =
  'bg-info-bg/60 hover:bg-info-bg [&>td:first-child]:shadow-[inset_3px_0_0_var(--color-info)]'
const PLAIN_ROW = 'even:bg-surface hover:bg-accent-tint/60'
// A past day with no check out: an amber tint and an amber edge at the left.
const MISSING_ROW =
  'bg-warning-bg [&>td:first-child]:shadow-[inset_4px_0_0_var(--color-warning)]'

const overtimeText = (item: AttendanceItem) =>
  item.is_overtime || (item.overtime_minutes ?? 0) > 0
    ? (item.overtime ?? formatMinutes(item.overtime_minutes))
    : null

/** "27 Nov 2026, 10:10 AM" — the day and its check-in time; just the day when there is none. */
function dateWithTime(item: AttendanceItem): string {
  const day = formatDay(item.work_date)
  const time = formatClock(item.check_in_at, item.check_in_time, true)
  return time === '—' ? day : `${day}, ${time}`
}

/** The date with its weekday, and what kind of day it is when it isn't a plain working day. */
function DayCell({ item }: { item: AttendanceItem }) {
  const special =
    item.holiday_name || (item.day_type && item.day_type !== 'working')
      ? item.holiday_name || humanize(item.day_type)
      : null
  return (
    <span className="flex min-w-0 flex-col">
      <span className="font-semibold">{dateWithTime(item)}</span>
      <span className="text-text-muted text-[0.74rem]">
        {item.weekday ?? ''}
        {special ? ` · ${special}` : ''}
      </span>
    </span>
  )
}

const lateText = (item: AttendanceItem) =>
  item.is_late ? (item.late_minutes ? `Late by ${item.late_minutes} min` : 'Late') : '—'

/** The date column: the date and its check-in time, the full date on hover. */
function DateCell({ item }: { item: AttendanceItem }) {
  const special =
    item.holiday_name || (item.day_type && item.day_type !== 'working')
      ? item.holiday_name || humanize(item.day_type)
      : null
  return (
    <span title={formatDayLongName(item.work_date)}>
      {dateWithTime(item)}
      {special && <span className="text-text-muted"> · {special}</span>}
    </span>
  )
}

/** A row opens only when the backend recorded punches for the day. */
const hasLog = (item: AttendanceItem) => (item.log?.length ?? 0) > 0

const DASH = <span className="text-text-muted">—</span>
/** What one chosen column shows for one attendance row. */
function ColumnCell({
  column,
  item,
  waiting,
}: {
  column: AttendanceColumnDef
  item: AttendanceItem
  /** The check out time waiting for approval, or ''. */
  waiting: string
}) {
  switch (column.id) {
    case 'date':
      return <DateCell item={item} />
    case 'status':
      return <StatusPill item={item} waiting={waiting !== ''} />
    case 'check_in':
      return <>{formatClock(item.check_in_at, item.check_in_time, true)}</>
    case 'check_out':
      if (waiting && waiting !== 'requested') return <>{timeText(waiting)} (asked)</>
      return <>{formatClock(item.check_out_at, item.check_out_time, true)}</>
    case 'breaks':
      return (item.breaks?.length ?? 0) > 0 || (item.break_minutes ?? 0) > 0 ? (
        <>{formatMinutes(item.break_minutes)}</>
      ) : (
        DASH
      )
    case 'worked':
      return (
        <span className="font-semibold">
          {item.worked ?? formatMinutes(item.worked_minutes)}
        </span>
      )
    case 'expected':
      return (item.expected_minutes ?? 0) > 0 ? (
        <>{item.expected ?? formatMinutes(item.expected_minutes)}</>
      ) : (
        DASH
      )
    case 'overtime': {
      const overtime = overtimeText(item)
      return overtime ? <span className="text-info font-bold">{overtime}</span> : DASH
    }
    case 'tags':
      return item.tags?.length ? <TagBadges tags={item.tags} /> : DASH
    case 'late':
      return (
        <span className={item.is_late ? 'text-warning font-semibold' : 'text-text-muted'}>
          {lateText(item)}
        </span>
      )
    case 'punches':
      return <>{item.punch_count ?? 0}</>
    case 'day_type':
      return item.day_type ? <>{humanize(item.day_type)}</> : DASH
  }
}

/** The step name shown under a dot on the timeline. */
function stepLabel(entry: NonNullable<AttendanceItem['log']>[number]): string {
  switch (entry.action) {
    case 'check_in':
      return 'Check-in'
    case 'check_out':
      return 'Check-out'
    case 'break_in':
      return 'Break start'
    case 'break_out':
      return 'Break end'
    default:
      return entry.label || humanize(entry.action)
  }
}

const CARD = 'border-border bg-bg rounded-xl border p-3'
const CARD_TITLE = 'mb-2.5 flex items-center gap-2 text-[0.82rem] font-bold'

function Tile({
  label,
  value,
  tone = 'default',
  icon: Icon,
}: {
  label: string
  value: string
  tone?: 'default' | 'warning'
  icon: typeof ClockIcon
}) {
  return (
    <div
      className={`flex min-w-0 items-center gap-2.5 rounded-lg px-2.5 py-2 ${
        tone === 'warning' ? 'bg-warning-bg text-warning' : 'bg-accent-tint text-accent'
      }`}
    >
      <Icon width={16} height={16} className="hidden shrink-0 @md:block" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="text-[0.68rem] opacity-80">{label}</span>
        <span className="text-[0.95rem] font-bold">{value}</span>
      </span>
    </div>
  )
}

/**
 * What sits under an opened row, as two cards: the **Daily Activity Timeline** (every punch of the
 * day in order as a stepper — the first and the last are filled, the last says "(Ongoing)" while it
 * has no check-out) and a **Summary** (worked, break, punches, late by, and any problems).
 */
function Details({ item, stacked = false }: { item: AttendanceItem; stacked?: boolean }) {
  // The punches stay in the order the backend sent them.
  const log = item.log ?? []
  const problems = item.problems ?? []
  const ongoing =
    log.length > 0 &&
    !item.check_out_at &&
    item.state !== 'off' &&
    log[log.length - 1].action !== 'check_out'
  const late = item.is_late
  const lateMinutes = item.late_minutes ?? 0

  return (
    <div>
      <div
        className={`grid gap-3 ${stacked ? '' : 'grid-cols-[minmax(0,13fr)_minmax(0,7fr)]'}`}
      >
        <section aria-label="Daily Activity Timeline" className={CARD}>
          <h3 className={CARD_TITLE}>
            <ClockIcon width={16} height={16} className="text-accent" />
            Daily Activity Timeline
          </h3>
          {log.length === 0 ? (
            <p className="text-text-muted text-[0.82rem]">
              Nothing was recorded this day.
            </p>
          ) : (
            <ol className="flex overflow-x-auto pb-1">
              {log.map((entry, index) => {
                const edge = index === 0 || index === log.length - 1
                return (
                  <li
                    key={entry.id ?? index}
                    className="relative flex min-w-[5.5rem] flex-1 flex-col items-center text-center"
                  >
                    {index > 0 && (
                      <span
                        aria-hidden="true"
                        className="bg-accent/50 absolute top-[0.45rem] right-1/2 left-[-50%] h-px"
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className={`relative z-[1] h-3.5 w-3.5 rounded-full border-2 ${
                        entry.voided
                          ? 'border-danger bg-bg'
                          : edge
                            ? 'border-accent bg-accent ring-accent-tint ring-2'
                            : 'border-accent bg-bg'
                      }`}
                    />
                    <span
                      className={`mt-1.5 text-[0.76rem] font-semibold ${
                        entry.voided ? 'text-text-muted line-through' : ''
                      }`}
                    >
                      {stepLabel(entry)}
                    </span>
                    <span className="text-text-muted text-[0.76rem]">
                      {formatClock(entry.at, entry.time, true)}
                    </span>
                    {entry.voided && (
                      <span className="text-danger text-[0.68rem]">voided</span>
                    )}
                    {ongoing && index === log.length - 1 && (
                      <span className="text-text-muted text-[0.68rem]">Ongoing</span>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
        </section>

        <section aria-label="Daily Summary" className={`${CARD} @container`}>
          <h3 className={CARD_TITLE}>
            <ActivityIcon width={16} height={16} className="text-accent" />
            Daily Summary
          </h3>
          <div className="grid grid-cols-2 gap-2 @xs:grid-cols-4">
            <Tile
              label="Worked"
              value={item.worked ?? formatMinutes(item.worked_minutes)}
              icon={ClockIcon}
            />
            <Tile
              label="Break"
              value={`${item.break_minutes ?? 0}m`}
              icon={ActivityIcon}
            />
            <Tile
              label="Punches"
              value={String(item.punch_count ?? log.length)}
              icon={ActivityIcon}
            />
            <Tile
              label={late ? 'Late by' : 'Arrival'}
              value={late ? (lateMinutes ? `${lateMinutes}m` : 'Late') : 'On time'}
              tone={late ? 'warning' : 'default'}
              icon={ClockIcon}
            />
          </div>
          {problems.length === 0 ? (
            <p className="text-text-muted mt-3 flex items-center gap-2 text-[0.8rem]">
              <CheckIcon width={14} height={14} className="text-accent" />
              No problems reported.
            </p>
          ) : (
            <ul className="text-warning mt-3 flex flex-col gap-1 text-[0.8rem]">
              {problems.map((problem, index) => (
                <li key={index} className="flex items-start gap-2">
                  <AlertTriangleIcon width={14} height={14} className="mt-0.5 shrink-0" />
                  {problem}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

/**
 * The results: a sticky-header table from `md` up (its own scrolling box) and stacked cards below it,
 * with the loading skeleton, error and empty states handled here. A chevron opens a row to the day's
 * punches, breaks and problems. Everything shown is the backend's answer.
 */
export function AttendanceList({
  items,
  columns,
  isPending,
  error,
  hasFilters,
  isStale,
  renderAction,
  asked,
  onRetry,
  onClearFilters,
}: AttendanceListProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const toggle = (key: string) =>
    setOpen((current) => {
      const next = new Set(current)
      if (!next.delete(key)) next.add(key)
      return next
    })

  if (error) {
    return (
      <Message>
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="text-text font-semibold">Couldn&apos;t load attendance</p>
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
          <p className="text-text font-semibold">No attendance found</p>
          <p>
            {hasFilters
              ? 'Nothing matches the current search, dates and filters.'
              : 'No attendance has been recorded for these dates.'}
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
  const span = columns.length + 1 + (renderAction ? 1 : 0)

  const missingCount = items.filter((item) => isMissing(item, asked)).length
  const missingNote = !isPending && missingCount > 0 && (
    <p className="text-warning border-border m-0 border-b px-3.5 py-2 text-[0.8rem] font-semibold">
      {missingCount} {missingCount === 1 ? 'day needs' : 'days need'} a check out
    </p>
  )

  if (!isDesktop) {
    return (
      <>
        {missingNote}
        <ul
          aria-busy={isPending || isStale}
          className={`flex flex-col gap-2.5 p-3 transition-opacity duration-150 ${dim}`}
        >
          {isPending
            ? Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <li
                  key={index}
                  aria-hidden="true"
                  className="border-border bg-surface h-24 animate-pulse rounded-xl border"
                />
              ))
            : items.map((item) => {
                const key = rowKey(item)
                const expandable = hasLog(item)
                const isOpen = expandable && open.has(key)
                return (
                  <li
                    key={key}
                    title={item.is_overtime ? 'Overtime day' : undefined}
                    className={`rounded-xl border p-3 ${
                      isMissing(item, asked)
                        ? 'border-warning bg-warning-bg'
                        : item.is_overtime
                          ? 'border-info bg-info-bg/60'
                          : 'border-border bg-bg'
                    }`}
                  >
                    <button
                      type="button"
                      aria-expanded={expandable ? isOpen : undefined}
                      disabled={!expandable}
                      onClick={() => toggle(key)}
                      className="flex w-full cursor-pointer items-start justify-between gap-3 border-none bg-transparent p-0 text-left disabled:cursor-default"
                    >
                      <span className="flex min-w-0 flex-col gap-1">
                        <DayCell item={item} />
                      </span>
                      <StatusPill item={item} waiting={waitingFor(item, asked) !== ''} />
                    </button>
                    <p className="text-text-muted mt-2 flex flex-wrap gap-x-3 text-[0.8rem]">
                      <span>
                        In {formatClock(item.check_in_at, item.check_in_time, true)}
                      </span>
                      <span>
                        Out {formatClock(item.check_out_at, item.check_out_time, true)}
                      </span>
                      <span>
                        Worked {item.worked ?? formatMinutes(item.worked_minutes)}
                      </span>
                      {overtimeText(item) && (
                        <span className="text-info font-bold">
                          Overtime {overtimeText(item)}
                        </span>
                      )}
                    </p>
                    {!!item.tags?.length && (
                      <div className="mt-2">
                        <TagBadges tags={item.tags} />
                      </div>
                    )}
                    {renderAction && (
                      <div className="mt-2 flex items-center gap-2">
                        {renderAction(item)}
                      </div>
                    )}
                    {isOpen && (
                      <div className="border-border mt-3 border-t pt-3">
                        <Details item={item} stacked />
                      </div>
                    )}
                  </li>
                )
              })}
        </ul>
      </>
    )
  }

  return (
    <>
      {missingNote}
      <div
        aria-busy={isPending || isStale}
        className="relative max-h-[min(68svh,760px)] overflow-auto lg:max-h-none lg:min-h-0 lg:flex-1"
      >
        <table
          style={{
            minWidth: `${attendanceTableMinWidthRem(columns) + (renderAction ? ACTION_COLUMN_REM : 0)}rem`,
          }}
          className={`w-full table-fixed border-collapse text-[0.85rem] transition-opacity duration-150 ${dim}`}
        >
          <thead>
            <tr>
              <th className={TH} style={{ width: `${ATTENDANCE_CHEVRON_COLUMN_REM}rem` }}>
                <span className="sr-only">Details</span>
              </th>
              {columns.map((column) => (
                <th
                  key={column.id}
                  style={{ width: `${column.width}rem` }}
                  className={
                    column.align === 'right'
                      ? TH_RIGHT
                      : column.align === 'center'
                        ? TH_CENTER
                        : TH
                  }
                >
                  {column.label}
                </th>
              ))}
              {renderAction && (
                <th className={TH_CENTER} style={{ width: `${ACTION_COLUMN_REM}rem` }}>
                  Action
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {isPending
              ? Array.from({ length: SKELETON_ROWS }, (_, row) => (
                  <tr key={row} aria-hidden="true" className="border-border border-b">
                    {Array.from({ length: span }, (_, cell) => (
                      <td key={cell} className={TD}>
                        <div className="bg-border/70 h-4 w-full max-w-24 animate-pulse rounded" />
                      </td>
                    ))}
                  </tr>
                ))
              : items.map((item) => {
                  const key = rowKey(item)
                  const expandable = hasLog(item)
                  const isOpen = expandable && open.has(key)
                  const Chevron = isOpen ? ChevronDownIcon : ChevronRightIcon
                  return (
                    <Fragment key={key}>
                      <tr
                        title={item.is_overtime ? 'Overtime day' : undefined}
                        className={`border-border border-b transition-colors ${
                          isMissing(item, asked)
                            ? MISSING_ROW
                            : item.is_overtime
                              ? OVERTIME_ROW
                              : PLAIN_ROW
                        }`}
                      >
                        <td className={TD}>
                          {expandable && (
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              aria-label={`${isOpen ? 'Hide' : 'Show'} details for ${formatDay(item.work_date)}`}
                              onClick={() => toggle(key)}
                              className="text-text-muted hover:text-accent cursor-pointer border-none bg-transparent p-0.5"
                            >
                              <Chevron width={16} height={16} />
                            </button>
                          )}
                        </td>
                        {columns.map((column) => (
                          <td
                            key={column.id}
                            className={`${TD} ${
                              column.align === 'right'
                                ? 'text-right'
                                : column.align === 'center'
                                  ? 'text-center'
                                  : ''
                            }`}
                          >
                            <ColumnCell
                              column={column}
                              item={item}
                              waiting={waitingFor(item, asked)}
                            />
                          </td>
                        ))}
                        {renderAction && (
                          <td className={`${TD} overflow-visible text-center`}>
                            {renderAction(item)}
                          </td>
                        )}
                      </tr>
                      {isOpen && (
                        <tr className="border-border bg-accent-tint/30 border-accent border-b border-l-2">
                          <td colSpan={span} className="px-3 py-2.5">
                            <Details item={item} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
          </tbody>
        </table>
      </div>
    </>
  )
}
