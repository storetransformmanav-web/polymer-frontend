import { useState } from 'react'
import { ChevronRightIcon } from '../../../components/ui/icons.tsx'
import { formatCurrency } from '../../../lib/format.ts'
import { usePayslipYear } from '../hooks/usePayroll.ts'
import { formatDay, paymentTone } from '../utils/payslipView.ts'
import { Sensitive } from '../../../components/ui/Sensitive.tsx'

const STEP =
  'border-border bg-bg text-text hover:border-accent inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border disabled:pointer-events-none disabled:opacity-50'

/** One employee's months for a year (`GET /hr/payroll/employees/{ref}/payslips`); a row opens that month's payslip. */
export function PayslipYearPanel({
  employeeRef,
  initialYear,
  currency,
  onOpenMonth,
}: {
  employeeRef: string
  /** The year to start on; 0 = this year. */
  initialYear: number
  currency: string
  onOpenMonth: (month: string) => void
}) {
  const [year, setYear] = useState(() => initialYear || new Date().getFullYear())
  const { items, isPending, error, retry } = usePayslipYear(employeeRef, year)

  return (
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto p-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Previous year"
          disabled={year <= 2000}
          onClick={() => setYear(year - 1)}
          className={STEP}
        >
          <ChevronRightIcon width={14} height={14} className="rotate-180" />
        </button>
        <h3 className="m-0 min-w-16 text-center text-[0.98rem] font-bold">{year}</h3>
        <button
          type="button"
          aria-label="Next year"
          disabled={year >= 2100}
          onClick={() => setYear(year + 1)}
          className={STEP}
        >
          <ChevronRightIcon width={14} height={14} />
        </button>
      </div>
      {error ? (
        <div className="text-text-muted flex flex-col items-center gap-3 py-8 text-center text-[0.9rem]">
          <p className="m-0">{error}</p>
          <button type="button" onClick={retry} className={STEP + ' w-auto px-3'}>
            Try again
          </button>
        </div>
      ) : isPending ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="bg-border h-8 animate-pulse rounded" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="text-text-muted m-0 py-8 text-center text-[0.9rem]">
          No payslips in {year}.
        </p>
      ) : (
        <table className="w-full border-collapse text-[0.85rem]">
          <thead>
            <tr className="bg-table-head text-left text-[0.7rem] font-bold tracking-wide uppercase">
              <th className="px-3 py-2.5">Month</th>
              <th className="px-3 py-2.5">Net pay</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => {
              // Only a real calendar month opens its payslip: a missing or odd one would open
              // another month's (no month at all opens last month).
              const month = /^\d{4}-\d{2}/.test(item.month) ? item.month.slice(0, 7) : ''
              const openable = month !== ''
              return (
                <tr key={item.month || index} className="border-border border-b">
                  <td className="px-3 py-2.5 font-medium">
                    {item.month_label || item.month}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">
                    <Sensitive label={`net pay, ${item.month_label || item.month}`}>
                      {item.net_pay_text || formatCurrency(item.net_pay ?? 0, currency)}
                    </Sensitive>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[0.72rem] font-bold ${paymentTone(item.status)}`}
                    >
                      {item.status_label || item.status || '—'}
                    </span>
                    {item.paid_on && (
                      <span className="text-text-muted ml-2 text-[0.74rem]">
                        {formatDay(item.paid_on)}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {openable && (
                      <button
                        type="button"
                        aria-label={`Open the payslip for ${item.month_label || item.month}`}
                        onClick={() => onOpenMonth(month)}
                        className="text-accent cursor-pointer border-none bg-transparent text-[0.8rem] font-semibold"
                      >
                        View payslip
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}
