import { Badge, type BadgeTone } from '../../../components/ui/Badge.tsx'
import type { PayrollDay } from '../../../lib/api/payroll.ts'
import { leaveText, minutesText, moneyText, timeText } from '../utils/format.ts'

const TH =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-3 text-left text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase backdrop-blur'
const TD = 'px-3 py-2 align-middle whitespace-nowrap'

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

/** Every day of the period: status, punches, hours, leave and what the day earned or had deducted. All the backend's. */
export function PayrollDaysTable({ days, currency, isStale }: PayrollDaysTableProps) {
  if (days.length === 0) {
    return (
      <p className="text-text-muted m-0 px-4 py-10 text-center text-[0.9rem]">
        No days in this period.
      </p>
    )
  }
  return (
    <div
      className={`min-h-0 flex-1 overflow-auto transition-opacity ${isStale ? 'opacity-60' : ''}`}
    >
      <table className="w-full min-w-[1000px] border-collapse text-[0.82rem]">
        <thead>
          <tr>
            <th className={TH}>Date</th>
            <th className={TH}>Status</th>
            <th className={TH}>Check in</th>
            <th className={TH}>Check out</th>
            <th className={TH}>Worked</th>
            <th className={TH}>Expected</th>
            <th className={TH}>Overtime</th>
            <th className={TH}>Leave</th>
            <th className={`${TH} text-right`}>Earned</th>
            <th className={`${TH} text-right`}>Deducted</th>
            <th className={TH}>Note</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => {
            const future = day.status === null
            return (
              <tr
                key={day.date}
                className={`border-border hover:bg-accent-tint/60 border-b transition-colors ${
                  future ? 'text-text-muted' : ''
                }`}
              >
                <td className={TD}>
                  <span className="font-semibold">{day.date.slice(8)}</span>{' '}
                  <span className="text-text-muted">{day.weekday}</span>
                </td>
                <td className={TD}>
                  {day.label ? <Badge tone={tone(day.status)}>{day.label}</Badge> : '—'}
                </td>
                <td className={`${TD} tabular-nums`}>{timeText(day.check_in_time)}</td>
                <td className={`${TD} tabular-nums`}>{timeText(day.check_out_time)}</td>
                <td className={`${TD} tabular-nums`}>
                  {future ? '—' : minutesText(day.worked_minutes)}
                </td>
                <td className={`${TD} tabular-nums`}>
                  {day.expected_minutes > 0 ? minutesText(day.expected_minutes) : '—'}
                </td>
                <td className={`${TD} tabular-nums`}>
                  {day.overtime_minutes > 0 ? minutesText(day.overtime_minutes) : '—'}
                </td>
                <td className={TD}>{leaveText(day.leave)}</td>
                <td className={`${TD} text-right tabular-nums`}>
                  {moneyText(day.day_pay, currency)}
                </td>
                <td className={`${TD} text-right tabular-nums`}>
                  {moneyText(day.deduction, currency)}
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
  )
}
