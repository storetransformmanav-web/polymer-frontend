import { useState } from 'react'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { Badge, type BadgeTone } from '../../../components/ui/Badge.tsx'
import type { PayrollDay } from '../../../lib/api/payroll.ts'
import type { LeaveTypeSetting } from '../../../lib/api/leave.ts'
import { useLeaveColours } from '../hooks/useLeaveColours.ts'
import { dayLabel, minutesText, moneyText, timeText } from '../utils/format.ts'
import { Sensitive } from '../../../components/ui/Sensitive.tsx'

const PAGE_SIZES = [10, 25, 50] as const

const TH =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-3 text-left text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase backdrop-blur'
const TD = 'px-3 py-2 align-middle whitespace-nowrap'
/**
 * The status pill reads as the backend wrote it ("7h 05m", not "7H 05M"), in the table's own type.
 * One width for every status, so the column lines up; a longer label wraps inside it.
 */
const STATUS_PILL =
  'w-32 text-center whitespace-normal! normal-case! tracking-normal! text-[0.76rem]! font-semibold!'

const LEAVE_WORD = /(^|_)leave($|_)/i

/**
 * The day is a leave day: the backend says so in its status or day type, or sends the leave itself
 * (one still waiting, refused or cancelled doesn't count) — the same rule as the attendance grid.
 */
function isLeaveDay(day: PayrollDay): boolean {
  if (LEAVE_WORD.test(day.status ?? '') || LEAVE_WORD.test(day.day_type ?? ''))
    return true
  const leave = day.leave
  if (
    leave === null ||
    leave === undefined ||
    leave === '' ||
    leave === false ||
    leave === 0
  )
    return false
  if (typeof leave === 'object') {
    const status = (leave as Record<string, unknown>).status
    return !/pending|reject|cancel/i.test(typeof status === 'string' ? status : '')
  }
  return true
}

const HEX = /^#[0-9a-f]{3,8}$/i
const word = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const same = (a: string, b: string) => a !== '' && a.toLowerCase() === b.toLowerCase()

/**
 * The colour of a leave day's type, as set in HRMS → Settings → Leave Types: the day's own colour
 * when the backend sends one, else its type found by code or name (in the leave, else the day's
 * label). Only a plain hex code is used; '' when the type can't be told (the day stays purple).
 */
function leaveColour(day: PayrollDay, types: LeaveTypeSetting[]): string {
  const leave =
    typeof day.leave === 'object' && day.leave !== null
      ? (day.leave as Record<string, unknown>)
      : null
  const own = word(leave?.color ?? leave?.colour ?? leave?.leave_color)
  if (HEX.test(own)) return own
  const keys = [
    word(leave?.code ?? leave?.leave_type ?? leave?.leave_code ?? leave?.type),
    word(leave?.name ?? leave?.leave_name),
    word(day.leave),
    word(day.label),
  ].filter(Boolean)
  const type = types.find((t) =>
    keys.some((key) => same(key, t.code) || same(key, t.name)),
  )
  // The label may carry more than the name ("Annual Leave (half day)").
  const byLabel =
    type ??
    types.find(
      (t) => t.name && word(day.label).toLowerCase().includes(t.name.toLowerCase()),
    )
  return byLabel && HEX.test(byLabel.color) ? byLabel.color : ''
}

function tone(status: string | null): BadgeTone {
  switch (status) {
    case 'absent':
      return 'danger'
    case 'present':
    case 'complete':
    case 'checked_out':
      return 'success'
    case 'late':
    case 'incomplete':
    case 'not_checked_in':
      return 'warning'
    default:
      return 'neutral'
  }
}

interface PayrollDaysTableProps {
  days: PayrollDay[]
  currency: string
  isStale: boolean
}

/** Every day of the period: status, punches, hours and what the day earned or had deducted. All the backend's. */
export function PayrollDaysTable({ days, currency, isStale }: PayrollDaysTableProps) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[1])
  const totalPages = Math.max(1, Math.ceil(days.length / pageSize))
  const current = Math.min(page, totalPages)
  const shown = days.slice((current - 1) * pageSize, current * pageSize)
  const types = useLeaveColours(days.some(isLeaveDay))
  if (days.length === 0) {
    return (
      <p className="text-text-muted m-0 px-4 py-10 text-center text-[0.9rem]">
        No days in this period.
      </p>
    )
  }
  return (
    <>
      <div
        className={`min-h-0 flex-1 overflow-auto transition-opacity ${isStale ? 'opacity-60' : ''}`}
      >
        <table className="w-full min-w-[780px] border-collapse text-[0.82rem]">
          <thead>
            <tr>
              <th className={TH}>Date</th>
              <th className={TH}>Day</th>
              <th className={TH}>Status</th>
              <th className={TH}>Check in</th>
              <th className={TH}>Check out</th>
              <th className={TH}>Worked</th>
              <th className={TH}>Overtime</th>
              <th className={`${TH} text-right`}>Day pay</th>
              <th className={`${TH} text-right`}>Deduction</th>
              <th className={TH}>Note</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((day) => {
              const future = day.status === null
              // A leave day is purple, as in Attendance: a tinted row with a purple left edge.
              const leave = isLeaveDay(day)
              // Its leave type's colour (a checked hex code), else the attendance purple.
              const colour = leave ? leaveColour(day, types) : ''
              const tint = colour
                ? {
                    backgroundColor: `color-mix(in srgb, ${colour} 10%, transparent)`,
                    boxShadow: `inset 3px 0 0 ${colour}`,
                  }
                : undefined
              return (
                <tr
                  key={day.date}
                  style={tint}
                  className={`border-border border-b transition-colors ${
                    leave
                      ? 'bg-violet-bg/60 hover:bg-violet-bg shadow-[inset_3px_0_0_var(--color-violet)]'
                      : 'hover:bg-accent-tint/60'
                  } ${future ? 'text-text-muted' : ''}`}
                >
                  <td className={`${TD} font-semibold tabular-nums`}>
                    {dayLabel(day.date)}
                  </td>
                  <td className={TD}>{day.weekday || '—'}</td>
                  <td className={TD}>
                    {day.label ? (
                      <Badge
                        tone={leave ? 'violet' : tone(day.status)}
                        className={STATUS_PILL}
                        style={
                          colour
                            ? {
                                color: colour,
                                borderColor: `color-mix(in srgb, ${colour} 35%, transparent)`,
                                backgroundColor: `color-mix(in srgb, ${colour} 16%, transparent)`,
                              }
                            : undefined
                        }
                      >
                        {day.label}
                      </Badge>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className={`${TD} tabular-nums`}>{timeText(day.check_in_time)}</td>
                  <td className={`${TD} tabular-nums`}>{timeText(day.check_out_time)}</td>
                  <td className={`${TD} tabular-nums`}>
                    {minutesText(day.worked_minutes)}
                  </td>
                  <td className={`${TD} tabular-nums`}>
                    {minutesText(day.overtime_minutes)}
                  </td>
                  <td className={`${TD} text-right tabular-nums`}>
                    <Sensitive label="earned">
                      {moneyText(day.day_pay, currency)}
                    </Sensitive>
                  </td>
                  <td className={`${TD} text-right tabular-nums`}>
                    <Sensitive label="deducted">
                      {moneyText(day.deduction, currency)}
                    </Sensitive>
                  </td>
                  <td
                    className={`${TD} text-text-muted max-w-[22rem] truncate`}
                    title={day.note ?? ''}
                  >
                    {day.note || '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <PaginationFooter
        compact
        sizes={PAGE_SIZES}
        page={current}
        pageSize={pageSize}
        total={days.length}
        totalPages={totalPages}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size)
          setPage(1)
        }}
      />
    </>
  )
}
