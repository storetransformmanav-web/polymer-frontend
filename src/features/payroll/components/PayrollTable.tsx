import { Fragment, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Highlight } from '../../../components/ui/Highlight.tsx'
import {
  CheckCircleIcon,
  ChevronRightIcon,
  EyeIcon,
  PencilIcon,
} from '../../../components/ui/icons.tsx'
import {
  ROW_ACTION,
  ROW_ACTION_ICON,
  ROW_ACTIONS,
} from '../../../components/ui/rowActions.ts'
import { ariaSort, SortButton } from '../../../components/ui/SortButton.tsx'
import { formatCurrency } from '../../../lib/format.ts'
import type { PayrollRow, PayrollSort } from '../../../lib/api/payroll.ts'
import { hoursText, shortNote } from '../utils/format.ts'
import { rowConfirmation, rowDownloaded, rowNetPay } from '../utils/confirmation.ts'
import { paymentTone, rowPayment } from '../utils/payslipView.ts'
import { Sensitive } from '../../../components/ui/Sensitive.tsx'

const TH =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-3 text-left text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase backdrop-blur'
const TD = 'px-3 py-2.5 align-middle text-left'
const SKELETON_ROWS = 8

interface PayrollTableProps {
  items: PayrollRow[]
  currency: string
  isPending: boolean
  error: string | null
  hasFilters: boolean
  isStale: boolean
  /** The query string of the period on screen (`?period=month&month=2026-12`), kept when a name is opened. */
  detailQuery?: string
  /** The column and direction the server sorted by. */
  sort: PayrollSort
  order: 'asc' | 'desc'
  onSort: (sort: PayrollSort, order: 'asc' | 'desc') => void
  /** Opens the payslip editor for a row; when missing (a week, not a month) no pencil is drawn. */
  onEditPayslip?: (row: PayrollRow) => void
  /**
   * False for a view-only user (Finance): Net pay, Confirmed by and Downloaded take the place of the
   * Confirmation and Payment columns.
   */
  canManage: boolean
  /** Leaves out Total pay, Payment and Confirmation: a manager's view of the running month. */
  hidePay?: boolean
  /** A row's Yes button was pressed: confirm that employee's pay. */
  onConfirm?: (row: PayrollRow) => void
  /** Employee codes ticked; the checkbox column shows only with `onToggle`. */
  selected?: ReadonlySet<string>
  /** The row is handed over, so a tick can keep who it is after the page changes. */
  onToggle?: (row: PayrollRow) => void
  onToggleAll?: (rows: PayrollRow[], on: boolean) => void
  onRetry: () => void
  onClearFilters: () => void
}

const MESSAGE_BUTTON =
  'border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors'

function Avatar({ initials }: { initials: string }) {
  return (
    <span
      aria-hidden="true"
      className="bg-accent-tint text-accent inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[0.7rem] font-bold"
    >
      {initials || '–'}
    </span>
  )
}

const PILL = 'rounded-full px-2.5 py-0.5 text-[0.72rem] font-bold whitespace-nowrap'

/** The confirmation button and badges share one size, so the column lines up. */
const CONFIRM_BOX =
  'inline-flex h-8 min-w-32 items-center justify-center gap-1.5 rounded-lg border px-3 text-[0.76rem] font-bold whitespace-nowrap'

/**
 * Paid or pending, and the **Yes, confirm** button. Once confirmed it is a green "Confirmed"
 * badge: the list has no way back.
 */
function ManagerCells({
  row,
  onConfirm,
}: {
  row: PayrollRow
  onConfirm: PayrollTableProps['onConfirm']
}) {
  const payment = rowPayment(row)
  const confirmation = rowConfirmation(row)
  const confirmed = confirmation?.tone === 'confirmed'
  const changed = confirmation?.tone === 'changed'
  const hover = [confirmation?.label, confirmation?.by, confirmation?.on]
    .filter(Boolean)
    .join(', ')
  return (
    <>
      <td className={`${TD} text-center`}>
        {payment.status ? (
          <span
            className={`${PILL} inline-flex items-center gap-1 ${paymentTone(payment.status)}`}
          >
            {payment.status === 'paid' && (
              <CheckCircleIcon width={14} height={14} aria-hidden="true" />
            )}
            {payment.label}
          </span>
        ) : (
          '—'
        )}
      </td>
      <td className={`${TD} text-center`}>
        {/* A week has no confirmation. One control per row: the state, or the way to confirm. */}
        {!confirmation && row.can_confirm !== true ? (
          '—'
        ) : confirmed ? (
          <span
            title={hover}
            className={`${CONFIRM_BOX} bg-success-bg text-success border-transparent`}
          >
            <CheckCircleIcon width={14} height={14} />
            {confirmation.label}
          </span>
        ) : onConfirm && row.employee.employee_code && row.can_confirm === true ? (
          <button
            type="button"
            aria-label={`Confirm pay for ${row.employee.full_name}`}
            title={hover || 'Confirm pay'}
            onClick={() => onConfirm(row)}
            className={`${CONFIRM_BOX} cursor-pointer bg-transparent transition-colors ${
              changed
                ? 'border-warning text-warning hover:bg-warning-bg'
                : 'border-accent text-accent hover:bg-accent hover:text-accent-contrast'
            }`}
          >
            <CheckCircleIcon width={14} height={14} />
            {changed ? 'Confirm again' : 'Yes, confirm'}
          </button>
        ) : (
          // Not allowed by the backend: only what the row says, with nothing to press.
          <span
            title={hover}
            className={`${CONFIRM_BOX} border-border text-text-muted border-dashed`}
          >
            {confirmation?.label}
          </span>
        )}
      </td>
    </>
  )
}

/** The leave days of the Days column: red when any were taken, plain when none. */
function LeaveDays({ days }: { days: number }) {
  return days > 0 ? (
    <span
      className="text-danger font-semibold"
      title={`${days} leave ${days === 1 ? 'day' : 'days'}`}
    >
      {days}
    </span>
  ) : (
    <>{days}</>
  )
}

/** What Finance needs beside the total: net pay, who confirmed and whether it was downloaded. */
function FinanceCells({ row, currency }: { row: PayrollRow; currency: string }) {
  const confirmation = rowConfirmation(row)
  const downloaded = rowDownloaded(row)
  return (
    <>
      <td className={`${TD} tabular-nums`}>
        <Sensitive label={`net pay of ${row.employee.full_name}`}>
          {rowNetPay(row, currency) || formatCurrency(0, currency)}
        </Sensitive>
      </td>
      <td className={TD}>
        <div>{confirmation?.by || confirmation?.label || '—'}</div>
        {confirmation?.on && (
          <div className="text-text-muted text-[0.74rem]">{confirmation.on}</div>
        )}
        {confirmation?.tone === 'changed' && (
          <div className="text-warning text-[0.74rem]">{confirmation.label}</div>
        )}
      </td>
      <td className={`${TD} text-center`}>
        {downloaded ? (
          <span
            title={downloaded.on}
            className={`${PILL} ${
              downloaded.done
                ? 'bg-success-bg text-success'
                : 'bg-warning-bg text-warning'
            }`}
          >
            {downloaded.done ? 'Downloaded' : 'Not yet'}
          </span>
        ) : (
          '—'
        )}
      </td>
    </>
  )
}

function Pill({ children }: { children: string }) {
  return (
    <span className="bg-accent-tint text-text-muted inline-block rounded-full px-2 py-0.5 text-[0.68rem] font-semibold capitalize">
      {children}
    </span>
  )
}

export function PayrollBreakdown({
  row,
  currency,
  className = 'mt-0 mr-4 mb-3.5 ml-11',
}: {
  row: PayrollRow
  currency: string
  className?: string
}) {
  const counts: [string, number][] = [
    ['Working days', row.working_days],
    ['Paid leave days', row.paid_leave_days],
    ['Present days', row.present_days],
    ['Unpaid leave days', row.unpaid_leave_days],
    ['Absent days', row.absent_days],
    ['Holiday days', row.holiday_days],
    ['Late days', row.late_days],
    ['Incomplete days', row.incomplete_days],
  ]
  if (row.not_employed_days > 0) counts.push(['Not employed days', row.not_employed_days])
  const GRID = 'grid grid-cols-[1.1fr_2fr_1fr] gap-2'
  return (
    <div
      className={`border-border bg-surface ${className} flex flex-wrap gap-6 border px-4 py-3.5 text-left`}
    >
      {row.pay ? (
        <div className="min-w-0 flex-[1_1_440px]">
          <div className="mb-2 text-[0.9rem] font-bold">Pay breakdown</div>
          <div
            className={`${GRID} bg-table-head px-2.5 py-1.5 text-[0.7rem] font-bold tracking-wide uppercase`}
          >
            <span>Item</span>
            <span>Detail</span>
            <span className="text-right">Amount</span>
          </div>
          {row.pay.lines.map((line, index) => (
            <div
              key={`${line.key}-${index}`}
              className={`${GRID} border-border border-b px-2.5 py-1.5 text-[0.82rem]`}
            >
              <span>{line.label}</span>
              <span className="text-text-muted">{line.detail || '—'}</span>
              <span className="text-right tabular-nums">
                <Sensitive label={line.label}>
                  {formatCurrency(line.amount, currency)}
                </Sensitive>
              </span>
            </div>
          ))}
          <div className="bg-accent-tint flex justify-between px-2.5 py-2 text-[0.85rem] font-bold">
            <span>Total pay</span>
            <span className="tabular-nums">
              <Sensitive label="total pay">
                {row.pay.total_pay_text || formatCurrency(row.pay.total_pay, currency)}
              </Sensitive>
            </span>
          </div>
        </div>
      ) : (
        <div className="bg-warning-bg text-warning border-warning min-w-0 flex-[1_1_440px] self-start border px-3.5 py-3 text-[0.82rem]">
          {row.salary_text && (
            <div className="font-bold">
              <Sensitive label="salary">{row.salary_text}</Sensitive>
            </div>
          )}
          {row.note}
        </div>
      )}
      <dl className="m-0 grid min-w-0 flex-[1_1_300px] grid-cols-2 content-start gap-x-7 text-[0.82rem]">
        {counts.map(([label, value]) => (
          <div key={label} className="border-border flex justify-between border-b py-1.5">
            <dt className="text-text-muted">{label}</dt>
            <dd className="m-0 font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** One row per employee; the chevron opens how the pay is made up. Every figure is the backend's. */
export function PayrollTable({
  items,
  currency,
  isPending,
  error,
  hasFilters,
  isStale,
  detailQuery = '',
  sort,
  order,
  onSort,
  canManage,
  hidePay = false,
  onConfirm,
  onEditPayslip,
  selected,
  onToggle,
  onToggleAll,
  onRetry,
  onClearFilters,
}: PayrollTableProps) {
  const navigate = useNavigate()
  const selectable = onToggle !== undefined
  const columns = (selectable ? 12 : 11) + (canManage ? 1 : 2) - (hidePay ? 3 : 0)
  const tickable = items.filter((row) => row.employee.employee_code)
  const allOn =
    tickable.length > 0 &&
    tickable.every((row) => selected?.has(row.employee.employee_code))
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })

  /** A header the API can sort by: a first click sorts ascending, the next one flips it. */
  const sortable = (column: PayrollSort, label: string) => (
    <th className={TH} aria-sort={ariaSort(sort === column, order)}>
      <SortButton
        label={label}
        active={sort === column}
        order={order}
        onClick={() =>
          onSort(column, sort === column && order === 'asc' ? 'desc' : 'asc')
        }
      />
    </th>
  )

  if (error) {
    return (
      <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-14 text-center text-[0.9rem]">
        <p className="m-0">{error}</p>
        <button type="button" onClick={onRetry} className={MESSAGE_BUTTON}>
          Try again
        </button>
      </div>
    )
  }
  if (!isPending && items.length === 0) {
    return (
      <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-14 text-center text-[0.9rem]">
        <p className="m-0">
          {hasFilters
            ? 'No employees match these filters.'
            : 'No payroll for this period.'}
        </p>
        {hasFilters && (
          <button type="button" onClick={onClearFilters} className={MESSAGE_BUTTON}>
            Clear All
          </button>
        )}
      </div>
    )
  }

  return (
    <div
      className={`relative min-h-0 flex-1 overflow-auto transition-opacity ${isStale ? 'opacity-60' : ''}`}
    >
      <table className="w-full min-w-[1100px] border-collapse text-[0.85rem]">
        <thead>
          <tr>
            {selectable && (
              <th className={`${TH} w-10`}>
                <input
                  type="checkbox"
                  aria-label="Select every employee on this page"
                  checked={allOn}
                  disabled={tickable.length === 0}
                  onChange={(event) => onToggleAll?.(tickable, event.target.checked)}
                  className="accent-accent h-4 w-4 cursor-pointer"
                />
              </th>
            )}
            <th className={`${TH} w-10`}>
              <span className="sr-only">Details</span>
            </th>
            {sortable('name', 'Employee')}
            {sortable('employee_code', 'Employee code')}
            <th className={TH}>Role</th>
            <th className={TH}>Salary</th>
            <th className={TH}>
              Days{' '}
              <span className="text-text-muted font-medium tracking-normal normal-case">
                Work / Present / Leave
              </span>
            </th>
            {sortable('worked', 'Worked')}
            <th className={TH}>Overtime</th>
            {!hidePay && sortable('total_pay', 'Total pay')}
            {hidePay ? null : canManage ? (
              <>
                <th className={`${TH} text-center`}>Payment</th>
                <th className={`${TH} text-center`}>Confirmation</th>
              </>
            ) : (
              <>
                <th className={TH}>Net pay</th>
                <th className={TH}>Confirmed by</th>
                <th className={`${TH} text-center`}>Downloaded</th>
              </>
            )}
            <th className={`${TH} text-center`}>Actions</th>
          </tr>
        </thead>
        <tbody aria-busy={isPending}>
          {isPending
            ? Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <tr key={index} className="border-border border-b">
                  <td colSpan={columns} className="px-3 py-3">
                    <div className="bg-border h-5 animate-pulse rounded" />
                  </td>
                </tr>
              ))
            : items.map((row) => {
                const id = row.employee.user_id || row.employee.employee_code
                const expanded = open.has(id)
                const panel = `payroll-detail-${id}`
                return (
                  <Fragment key={id}>
                    <tr className="border-border hover:bg-accent-tint/60 border-b transition-colors">
                      {selectable && (
                        <td className={TD}>
                          {row.employee.employee_code && (
                            <input
                              type="checkbox"
                              aria-label={`Select ${row.employee.full_name}`}
                              checked={selected?.has(row.employee.employee_code) ?? false}
                              onChange={() => onToggle?.(row)}
                              className="accent-accent h-4 w-4 cursor-pointer"
                            />
                          )}
                        </td>
                      )}
                      <td className={TD}>
                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-controls={panel}
                          aria-label={`${expanded ? 'Hide' : 'Show'} pay details for ${row.employee.full_name}`}
                          onClick={() => toggle(id)}
                          className="text-text-muted hover:text-accent cursor-pointer border-none bg-transparent p-1"
                        >
                          <ChevronRightIcon
                            width={16}
                            height={16}
                            className={`transition-transform ${expanded ? 'rotate-90' : ''}`}
                          />
                        </button>
                      </td>
                      <td className={TD}>
                        <div className="flex items-center gap-2.5">
                          <Avatar initials={row.employee.initials} />
                          <div className="min-w-0">
                            <div className="font-semibold">
                              <Link
                                to={`/hrms/payroll/${encodeURIComponent(id)}${detailQuery}`}
                                className="text-text hover:text-accent hover:underline"
                              >
                                <Highlight text={row.employee.full_name} />
                              </Link>
                            </div>
                            {!row.is_active && (
                              <div className="text-text-muted text-[0.74rem]">
                                Inactive
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className={`${TD} tabular-nums`}>
                        <Highlight text={row.employee.employee_code} />
                      </td>
                      <td className={TD}>{row.employee.role_label || '—'}</td>
                      <td className={TD}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span>
                            <Sensitive label={`salary of ${row.employee.full_name}`}>
                              {row.salary_text || formatCurrency(0, currency)}
                            </Sensitive>
                          </span>
                          {row.salary_type && <Pill>{row.salary_type}</Pill>}
                        </div>
                      </td>
                      <td className={`${TD} tabular-nums`}>
                        {`${row.working_days} / ${row.present_days} / `}
                        <LeaveDays days={row.paid_leave_days + row.unpaid_leave_days} />
                      </td>
                      <td className={TD}>
                        <div className="font-medium">
                          {hoursText(row.worked, row.worked_minutes)}
                        </div>
                        {row.expected && (
                          <div className="text-text-muted text-[0.74rem]">
                            of {row.expected}
                          </div>
                        )}
                      </td>
                      <td className={TD}>
                        {hoursText(row.overtime, row.overtime_minutes)}
                      </td>
                      {!hidePay && (
                        <td className={TD}>
                          <span
                            className={`inline-block max-w-[16rem] rounded-lg px-3 py-1.5 tabular-nums ${
                              row.pay
                                ? 'bg-accent-tint text-accent text-[0.88rem] font-bold'
                                : 'bg-warning-bg text-warning text-[0.78rem] font-semibold'
                            }`}
                          >
                            {row.pay ? (
                              <Sensitive label={`total pay of ${row.employee.full_name}`}>
                                {row.pay.total_pay_text ||
                                  formatCurrency(row.pay.total_pay, currency)}
                              </Sensitive>
                            ) : (
                              <>
                                {row.salary_text && (
                                  <span className="block">
                                    <Sensitive label="salary">
                                      {row.salary_text}
                                    </Sensitive>
                                  </span>
                                )}
                                <span className="block">
                                  {shortNote(row.note) || formatCurrency(0, currency)}
                                </span>
                              </>
                            )}
                          </span>
                        </td>
                      )}
                      {hidePay ? null : canManage ? (
                        <ManagerCells row={row} onConfirm={onConfirm} />
                      ) : (
                        <FinanceCells row={row} currency={currency} />
                      )}
                      <td className={`${TD} text-center`}>
                        <span className={ROW_ACTIONS}>
                          <button
                            type="button"
                            aria-label={`View ${row.employee.full_name}`}
                            title="View"
                            onClick={() =>
                              void navigate(
                                `/hrms/payroll/${encodeURIComponent(id)}${detailQuery}`,
                              )
                            }
                            className={ROW_ACTION}
                          >
                            <EyeIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
                          </button>
                          {onEditPayslip && (
                            <button
                              type="button"
                              aria-label={`Edit payslip for ${row.employee.full_name}`}
                              title="Edit payslip"
                              onClick={() => onEditPayslip(row)}
                              className={ROW_ACTION}
                            >
                              <PencilIcon
                                width={ROW_ACTION_ICON}
                                height={ROW_ACTION_ICON}
                              />
                            </button>
                          )}
                        </span>
                      </td>
                    </tr>
                    {expanded && (
                      <tr id={panel} className="border-border border-b">
                        <td colSpan={columns} className="p-0">
                          <PayrollBreakdown row={row} currency={currency} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
        </tbody>
      </table>
    </div>
  )
}
