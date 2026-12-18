import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  DetailsHeader,
  HeaderChip,
  HeaderTile,
  StatusPill,
} from '../../../components/ui/DetailsHeader.tsx'
import { ExportButton, ExportStatus } from '../../../components/ui/ExportControls.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import {
  CalendarIcon,
  ClockIcon,
  CreditCardIcon,
  FileTextIcon,
  LayersIcon,
  PoundIcon,
  TagIcon,
  TrendingUpIcon,
  UserCogIcon,
  UsersIcon,
  XCircleIcon,
  XIcon,
  CheckCircleIcon,
  CheckIcon,
} from '../../../components/ui/icons.tsx'
import { KpiCards, type Kpi } from '../../../components/ui/KpiCards.tsx'
import { useAccess } from '../../../hooks/useAccess.ts'
import { useCsvExport } from '../../../hooks/useCsvExport.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { PAYROLL_PERIODS, type PayrollPeriodKind } from '../../../lib/api/payroll.ts'
import { formatCurrency } from '../../../lib/format.ts'
import { ConfirmPayDialog, type ConfirmRequest } from '../components/ConfirmPayDialog.tsx'
import { DownloadPayDialog } from '../components/DownloadPayDialog.tsx'
import { PayrollDaysTable } from '../components/PayrollDaysTable.tsx'
import { PayrollPeriodPicker } from '../components/PayrollPeriodPicker.tsx'
import { PayDialog, SalaryDialog } from '../components/PayslipDialogs.tsx'
import { SalaryIncrementDialog } from '../components/SalaryIncrementDialog.tsx'
import { SALARY_PER } from '../utils/salary.ts'
import { PayslipPanel } from '../components/PayslipPanel.tsx'
import { PayslipYearPanel } from '../components/PayslipYearPanel.tsx'
import { ReasonButton } from '../components/ReasonButton.tsx'
import { NextSalary, SalaryHistory } from '../components/SalaryHistory.tsx'
import { useEmployeePayroll } from '../hooks/useEmployeePayroll.ts'
import { ukMonth, usePaidMarks, useSalaryRecord } from '../hooks/usePayroll.ts'
import { CONFIRMATION_TONE, rowConfirmation } from '../utils/confirmation.ts'
import { paymentTone, rowPayment } from '../utils/payslipView.ts'
import {
  hoursText,
  stampText,
  withoutColumn,
  withoutFooterRows,
  withoutSummaryRows,
} from '../utils/format.ts'
import { Sensitive } from '../../../components/ui/Sensitive.tsx'

const CARD = 'border-border bg-bg flex flex-col overflow-hidden rounded-2xl border'
const NAV_BUTTON =
  'border-border bg-bg text-text hover:border-accent inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const dash = '—'
const SALARY_BUTTON =
  'bg-accent text-accent-contrast hover:bg-accent-hover inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border-none text-[0.88rem] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50'

function CardTitle({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: typeof UsersIcon
  title: string
  subtitle?: string
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="bg-accent-tint text-accent inline-flex size-10 shrink-0 items-center justify-center rounded-xl">
        <Icon width={20} height={20} />
      </span>
      <div className="min-w-0">
        <h2 className="m-0 text-[0.98rem] font-bold">{title}</h2>
        {subtitle && <p className="text-text-muted m-0 text-[0.76rem]">{subtitle}</p>}
      </div>
    </div>
  )
}

function InfoRow({
  icon: Icon,
  label,
  value,
  sensitive = false,
}: {
  icon?: typeof UsersIcon
  label: string
  value: ReactNode
  /** A pay figure: masked in privacy mode. */
  sensitive?: boolean
}) {
  return (
    <div className="border-border flex items-center justify-between gap-3 border-b py-2 text-[0.84rem] last:border-b-0">
      <span className="text-text-muted inline-flex items-center gap-2.5">
        {Icon && <Icon width={16} height={16} />}
        {label}
      </span>
      <span className="text-right font-semibold tabular-nums">
        {sensitive ? <Sensitive label={label}>{value}</Sensitive> : value}
      </span>
    </div>
  )
}

/**
 * One employee's payroll (`/hrms/payroll/:ref`): the employee, their work schedule and salary on the
 * left; the period, the day counts, the daily breakdown / pay summary and the payroll settings and
 * rules on the right. The period lives in the address (`?period=month&month=2026-12`), so Back and
 * a reload keep it. Every figure and word is the backend's.
 */
export function PayrollEmployeePage({
  employeeRef: ref,
  onName,
}: {
  /** The CRM user id, else the employee code. */
  employeeRef: string
  /** Told the person's name once it is known, for their tab. */
  onName: (ref: string, name: string) => void
}) {
  const navigate = useNavigate()
  const [search, setSearch] = useSearchParams()
  const kind: PayrollPeriodKind =
    PAYROLL_PERIODS.find((p) => p === search.get('period')) ?? 'month'
  const month = search.get('month') ?? undefined
  const week = search.get('week') ?? undefined
  const queryParams = {
    period: kind,
    // An address with no month opens on last month, like the list.
    ...(kind === 'month' ? { month: month || ukMonth(-1) } : {}),
    ...(kind === 'week' && week ? { week } : {}),
  }
  const payroll = useEmployeePayroll(ref, queryParams)
  const { data } = payroll
  const row = data?.row
  const period = data?.period
  const settings = data?.settings
  const currency = settings?.currency || 'GBP'
  const csv = useCsvExport()
  const [view, setView] = useState<'daily' | 'payslip' | 'year' | 'history'>('daily')
  const [notice, setNotice] = useState<string | null>(null)
  const [salaryOpen, setSalaryOpen] = useState(false)
  const [incrementOpen, setIncrementOpen] = useState(false)
  // `payroll.manage: false` (Finance): the daily details and the download only.
  const { canManage } = useAccess('payroll')
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null)
  const [downloadOpen, setDownloadOpen] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  // Pay is confirmed and paid by month. Only once the month asked for is the one on screen: not
  // in Week view, and not while the previous period is still shown as the next one loads.
  const monthOnScreen =
    kind === 'month' &&
    (period?.kind || 'month') === 'month' &&
    !payroll.isShowingPrevious
  // A payslip is for a calendar month; the answer's own first day names it (YYYY-MM).
  const payslipMonth =
    monthOnScreen && /^\d{4}-\d{2}/.test(period?.date_from ?? '')
      ? (period?.date_from ?? '').slice(0, 7)
      : ''
  const payslipRef = row?.employee.employee_code || row?.employee.user_id || ''
  const fullName = row?.employee.full_name
  const salaryRecord = useSalaryRecord(payslipRef, canManage)
  const salary = salaryRecord.record
  const payType = salary?.salaryType ?? row?.salary_type ?? ''
  // The salary in effect now: the saved record, else what the row says for this pay type.
  const currentSalary =
    salary && salary.salary !== null
      ? salary.salary
      : row?.salary_type === 'hourly'
        ? row.hourly_rate
        : row?.salary_type === 'monthly' && kind === 'month'
          ? (row?.period_salary ?? null)
          : null
  // An increment raises a saved salary of a known pay type; it keeps that type.
  const canIncrement =
    currentSalary !== null && currentSalary > 0 && payType in SALARY_PER

  useEffect(() => {
    if (fullName) onName(ref, fullName)
  }, [ref, fullName, onName])

  const exportEmployee = () =>
    void csv.start({
      // The daily table only, without the backend's Note and Day columns.
      read: async (signal) =>
        withoutColumn(
          withoutColumn(
            withoutFooterRows(
              withoutSummaryRows(
                await api.hr.exportEmployeePayroll(ref, queryParams, signal),
              ),
            ),
            'Note',
          ),
          'Day',
        ),
      filename: () => {
        const p = (n: number) => String(n).padStart(2, '0')
        const d = new Date()
        const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
        const who = row?.employee.employee_code || ref
        const when = (period?.label || 'payroll')
          .replace(/[^a-z0-9]+/gi, '-')
          .toLowerCase()
        return `payroll_${who}_${when}_${stamp}.csv`
      },
      format: 'excel',
      summary: `${row?.employee.full_name || 'employee'}’s payroll`,
    })

  const goTo = (changes: { period: PayrollPeriodKind; anchor: string }) => {
    const next = new URLSearchParams()
    next.set('period', changes.period)
    if (changes.anchor)
      next.set(changes.period === 'month' ? 'month' : 'week', changes.anchor)
    setSearch(next)
  }

  const cards: Kpi[] = [
    {
      label: 'Working days',
      value: row ? String(row.working_days) : dash,
      info: 'Working days in the period so far',
      icon: CalendarIcon,
    },
    {
      label: 'Present days',
      value: row ? String(row.present_days) : dash,
      info: 'Days worked out of the working days',
      icon: CheckCircleIcon,
    },
    {
      label: 'Absent days',
      value: row ? String(row.absent_days) : dash,
      info: 'Working days with no check in',
      icon: XCircleIcon,
      tone: row && row.absent_days > 0 ? 'danger' : undefined,
    },
    {
      label: 'Worked',
      value: row ? hoursText(row.worked, row.worked_minutes) : dash,
      info: 'Hours worked from attendance',
      icon: ClockIcon,
    },
    {
      label: 'Overtime',
      value: row ? hoursText(row.overtime, row.overtime_minutes) : dash,
      info: 'Hours over the expected day plus grace',
      icon: ClockIcon,
    },
  ]

  // A dash only until the answer arrives; after that an amount the backend left out is £0.00.
  const money = (value: number | null | undefined) =>
    row ? formatCurrency(value ?? 0, currency) : dash
  const emp = row?.employee
  const confirmation = row ? rowConfirmation(row) : null
  const payment = row ? rowPayment(row) : null
  const code = emp?.employee_code ?? ''
  const paidMarks = usePaidMarks()
  // The row's own payment status wins; without one, a month paid from this screen counts as paid,
  // so Mark as paid is not offered a second time.
  const paid = payment?.status
    ? payment.status === 'paid'
    : paidMarks.isMarked(payslipMonth, code)
  // The month on screen is still running (the backend's own flag): its pay can't be confirmed
  // or paid yet, as on the list, which leaves those columns out for it.
  const monthRunning = period?.is_current === true
  // Pay is marked as paid only once it is confirmed, and only once: after that the button stays,
  // switched off, and says why on hover.
  const showMarkPaid = confirmation?.tone === 'confirmed' && !monthRunning
  const paidReason = paid
    ? `Already marked as paid for ${period?.label || 'this month'}. To change it, reopen the month on the Payslip tab.`
    : null
  const askConfirm = (status: ConfirmRequest['status']) => {
    setNotice(null)
    setConfirmRequest({
      status,
      employees: [{ code, name: emp?.full_name || code }],
    })
  }
  const schedule = emp?.schedule

  if (payroll.error) {
    return (
      <div className="text-text-muted flex flex-col items-center gap-3 py-14 text-center text-[0.9rem]">
        <p className="m-0">{payroll.error}</p>
        <div className="flex gap-2">
          <button type="button" onClick={payroll.retry} className={NAV_BUTTON}>
            Try again
          </button>
          <button
            type="button"
            onClick={() => navigate('/hrms/payroll')}
            className={NAV_BUTTON}
          >
            Back to payroll
          </button>
        </div>
      </div>
    )
  }

  return (
    <article className="border-border bg-bg overflow-hidden rounded-2xl border lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
      <HeaderRefresh visible refreshing={payroll.isFetching} onRefresh={payroll.retry} />

      <DetailsHeader
        className="border-border mx-4 mt-4 shrink-0 border-b pb-3 sm:mx-5"
        visual={<HeaderTile>{emp?.initials || '–'}</HeaderTile>}
        title={emp?.full_name || 'Employee payroll'}
        status={
          row ? (
            <StatusPill
              label={row.is_active ? 'Active' : 'Inactive'}
              tone={row.is_active ? 'success' : 'neutral'}
            />
          ) : undefined
        }
        chips={
          emp ? (
            <>
              {emp.employee_code && (
                <HeaderChip showLabel icon={TagIcon} label="Employee code">
                  {emp.employee_code}
                </HeaderChip>
              )}
              {emp.role_label && (
                <HeaderChip showLabel icon={UserCogIcon} label="Role">
                  {emp.role_label}
                </HeaderChip>
              )}
              {emp.position && (
                <HeaderChip showLabel icon={FileTextIcon} label="Position">
                  {emp.position}
                </HeaderChip>
              )}
              {emp.department && (
                <HeaderChip showLabel icon={LayersIcon} label="Department">
                  {emp.department}
                </HeaderChip>
              )}
              {confirmation?.by && (
                <HeaderChip showLabel icon={CheckCircleIcon} label="Confirmed by">
                  {[confirmation.by, confirmation.on].filter(Boolean).join(', ')}
                </HeaderChip>
              )}
              {settings?.updated_at && (
                <HeaderChip showLabel icon={ClockIcon} label="Last updated">
                  {stampText(settings.updated_at)}
                </HeaderChip>
              )}
              {settings?.updated_by && (
                <HeaderChip showLabel icon={UserCogIcon} label="Updated by">
                  {settings.updated_by}
                </HeaderChip>
              )}
            </>
          ) : undefined
        }
        onBack={() => navigate('/hrms/payroll')}
        backLabel="Back to payroll"
      />

      <div className="grid gap-4 p-3 sm:p-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[19rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
        {/* Left column: employee, schedule, salary */}
        <div className="flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto [&>*]:shrink-0">
          <section aria-label="Work schedule" className={`${CARD} gap-2 p-4`}>
            <CardTitle
              icon={CalendarIcon}
              title="Work Schedule"
              subtitle={schedule?.label || undefined}
            />
            <div>
              <InfoRow
                icon={CalendarIcon}
                label="Week off"
                value={schedule?.week_off_label || dash}
              />
              <InfoRow
                icon={ClockIcon}
                label="Daily hours"
                value={schedule?.daily || dash}
              />
              <InfoRow
                icon={LayersIcon}
                label="Weekly hours"
                value={schedule?.weekly || dash}
              />
            </div>
          </section>

          <section aria-label="Salary information" className={`${CARD} gap-2 p-4`}>
            <CardTitle icon={CreditCardIcon} title="Salary Information" />
            <div>
              {row?.pay && (
                <InfoRow
                  icon={PoundIcon}
                  label="Total pay"
                  sensitive
                  value={row.pay.total_pay_text || money(row.pay.total_pay)}
                />
              )}
              <InfoRow
                icon={FileTextIcon}
                label="Salary type"
                value={
                  <span className="capitalize">
                    {salary?.salaryType || row?.salary_type || dash}
                  </span>
                }
              />
              <InfoRow
                icon={PoundIcon}
                label="Salary"
                sensitive
                value={salary?.salaryText || row?.salary_text || money(null)}
              />
              <InfoRow
                icon={ClockIcon}
                label="Hourly rate"
                sensitive
                value={money(row?.hourly_rate)}
              />
              <InfoRow
                icon={CalendarIcon}
                label="Period salary"
                sensitive
                value={money(row?.period_salary)}
              />
              <InfoRow
                icon={CalendarIcon}
                label="Day rate"
                sensitive
                value={money(row?.day_rate)}
              />
              <InfoRow
                icon={ClockIcon}
                label="Overtime rate"
                sensitive
                value={
                  settings?.overtime_rate_text ||
                  (settings ? money(settings.overtime_rate) : dash)
                }
              />
            </div>
            {/* The one way to change pay here: an increment, or the first salary when none is saved. */}
            {canManage && row && payslipRef && (
              <div className="border-border border-t pt-3">
                {salaryRecord.error && !canIncrement ? (
                  // Not knowing the saved salary is not the same as having none: "Set salary"
                  // here could overwrite one.
                  <div className="flex flex-col items-center gap-2 text-center">
                    <FormMessage tone="error">
                      {`The saved salary could not be read: ${salaryRecord.error}`}
                    </FormMessage>
                    <button
                      type="button"
                      onClick={salaryRecord.retry}
                      className={NAV_BUTTON}
                    >
                      Try again
                    </button>
                  </div>
                ) : canIncrement || salaryRecord.loading ? (
                  <button
                    type="button"
                    disabled={!canIncrement}
                    onClick={() => {
                      setNotice(null)
                      setIncrementOpen(true)
                    }}
                    className={SALARY_BUTTON}
                  >
                    <TrendingUpIcon width={18} height={18} />
                    Give increment
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setNotice(null)
                        setSalaryOpen(true)
                      }}
                      className={SALARY_BUTTON}
                    >
                      <PoundIcon width={18} height={18} />
                      Set salary
                    </button>
                    <p className="text-text-muted m-0 mt-1.5 text-center text-[0.75rem]">
                      No salary is saved yet. Set one to give increments later.
                    </p>
                  </>
                )}
              </div>
            )}
            {salary?.next && (
              <NextSalary
                change={salary.next}
                employeeRef={payslipRef}
                currency={currency}
                onDone={setNotice}
              />
            )}
          </section>
        </div>

        {/* Right column: period, figures, daily table / summary, settings and rules */}
        <div className="flex min-w-0 flex-col gap-4 lg:min-h-0">
          <div className="shrink-0">
            <KpiCards compact items={cards} />
          </div>

          <section
            aria-label="Payroll details"
            className={`${CARD} min-h-[26rem] lg:min-h-0 lg:flex-1`}
          >
            <div className="border-border flex shrink-0 items-center gap-1 border-b px-4 py-2">
              <div role="tablist" aria-label="Payroll views" className="flex gap-1">
                {(
                  [
                    ['daily', 'Daily Details'],
                    ['payslip', 'Payslip'],
                    ['year', 'Year'],
                    ['history', 'Salary History'],
                  ] as const
                )
                  .filter(([key]) => canManage || key === 'daily')
                  .map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={view === key}
                      disabled={key !== 'daily' && !payslipRef}
                      onClick={() => setView(key)}
                      className={`cursor-pointer rounded-lg border-none px-3 py-1.5 text-[0.88rem] font-bold transition-colors disabled:pointer-events-none disabled:opacity-50 ${
                        view === key
                          ? 'bg-accent-tint text-accent'
                          : 'text-text-muted hover:text-text bg-transparent'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
              </div>
              <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                {view === 'daily' && (
                  <>
                    <div className="max-w-[14rem] min-w-0">
                      <ExportStatus
                        state={csv.state}
                        onCancel={csv.cancel}
                        onDismiss={csv.dismiss}
                      />
                    </div>
                    <ExportButton
                      label="Download CSV"
                      disabled={!row || csv.state.status === 'running'}
                      onClick={() => setDownloadOpen(true)}
                    />
                  </>
                )}
                {view !== 'history' && (
                  <PayrollPeriodPicker
                    kind={kind}
                    label={period?.label ?? ''}
                    dateFrom={period?.date_from ?? ''}
                    dateTo={period?.date_to ?? ''}
                    onApply={goTo}
                  />
                )}
              </div>
            </div>
            {row && (
              <div className="border-border flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-2">
                <span className="text-text-muted text-[0.82rem]">Pay confirmation</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[0.72rem] font-bold ${CONFIRMATION_TONE[confirmation?.tone ?? 'open']}`}
                >
                  {confirmation?.label ?? '—'}
                </span>
                {payment?.label && (
                  <>
                    <span className="text-text-muted ml-2 text-[0.82rem]">Payment</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[0.72rem] font-bold ${paymentTone(payment.status)}`}
                    >
                      {payment.label}
                    </span>
                  </>
                )}
                {canManage && code && kind === 'week' && (
                  <span className="text-text-muted ml-auto text-[0.78rem]">
                    Pay is confirmed by month. Switch to Month to confirm it.
                  </span>
                )}
                {canManage && code && payslipMonth && monthRunning && (
                  <span className="text-text-muted ml-auto text-[0.78rem]">
                    Pay can be confirmed once {period?.label || 'this month'} is over.
                  </span>
                )}
                {canManage && code && payslipMonth && !monthRunning && (
                  <div className="ml-auto flex flex-wrap gap-2">
                    {row.can_undo === true && (
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => askConfirm('not_confirmed')}
                        className={NAV_BUTTON}
                      >
                        Set to Not confirmed
                      </button>
                    )}
                    {showMarkPaid && (
                      <ReasonButton
                        reason={paidReason}
                        opensDialog
                        onClick={() => {
                          setNotice(null)
                          setPayOpen(true)
                        }}
                        className={`${NAV_BUTTON} bg-accent text-accent-contrast border-transparent`}
                      >
                        <PoundIcon width={16} height={16} />
                        Mark as paid
                      </ReasonButton>
                    )}
                    {row.can_confirm === true && (
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => askConfirm('confirmed')}
                        className={`${NAV_BUTTON} bg-accent text-accent-contrast border-transparent`}
                      >
                        <CheckCircleIcon width={16} height={16} />
                        Confirm
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {payroll.refreshError && (
              // A failed re-read keeps the figures already shown, and says they may be out of date.
              <div className="shrink-0 px-4 pt-3">
                <FormMessage tone="error">
                  {`These figures could not be refreshed: ${payroll.refreshError} They may be out of date.`}
                </FormMessage>
              </div>
            )}
            {notice && (
              <div className="shrink-0 px-4 pt-3">
                <div
                  role="status"
                  className="bg-accent-tint flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-[0.88rem] font-semibold"
                >
                  <span className="bg-accent text-accent-contrast inline-flex size-7 shrink-0 items-center justify-center rounded-full">
                    <CheckIcon width={16} height={16} />
                  </span>
                  <span className="min-w-0 flex-1">{notice}</span>
                  <button
                    type="button"
                    aria-label="Dismiss message"
                    onClick={() => setNotice(null)}
                    className="text-text-muted hover:text-text shrink-0 cursor-pointer border-none bg-transparent p-1"
                  >
                    <XIcon width={16} height={16} />
                  </button>
                </div>
              </div>
            )}
            {view === 'history' && canManage && payslipRef ? (
              <div
                role="tabpanel"
                aria-label="Salary history"
                className="min-h-0 flex-1 overflow-y-auto p-4"
              >
                <SalaryHistory
                  record={salary}
                  currency={currency}
                  error={salaryRecord.error}
                  onRetry={salaryRecord.retry}
                />
              </div>
            ) : view === 'payslip' && row && payroll.isShowingPrevious ? (
              // The period is changing: no other month's payslip in the meantime.
              <div className="flex flex-col gap-2 p-4" aria-busy="true">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="bg-border h-6 animate-pulse rounded" />
                ))}
              </div>
            ) : view === 'payslip' && row ? (
              <PayslipPanel
                row={row}
                monthRunning={monthRunning}
                month={payslipMonth}
                monthLabel={period?.label ?? ''}
                currency={currency}
                onNotice={setNotice}
              />
            ) : view === 'year' && payslipRef ? (
              <PayslipYearPanel
                employeeRef={payslipRef}
                initialYear={Number(payslipMonth.slice(0, 4)) || 0}
                currency={currency}
                onOpenMonth={(month) => {
                  goTo({ period: 'month', anchor: month })
                  setView('payslip')
                }}
              />
            ) : payroll.isPending ? (
              <div className="flex flex-col gap-2 p-4" aria-busy="true">
                {Array.from({ length: 7 }, (_, i) => (
                  <div key={i} className="bg-border h-6 animate-pulse rounded" />
                ))}
              </div>
            ) : (
              <PayrollDaysTable
                key={`${period?.date_from}-${kind}`}
                days={data?.days ?? []}
                currency={currency}
                isStale={payroll.isShowingPrevious}
              />
            )}
          </section>
        </div>
      </div>
      {confirmRequest && period && payslipMonth && (
        <ConfirmPayDialog
          request={confirmRequest}
          dateFrom={`${payslipMonth}-01`}
          periodLabel={period.label}
          onClose={() => setConfirmRequest(null)}
          onDone={(message) => {
            setConfirmRequest(null)
            setNotice(message || 'Saved.')
          }}
        />
      )}
      {payOpen && period && payslipMonth && code && (
        <PayDialog
          month={payslipMonth}
          monthLabel={period.label}
          employees={[code]}
          who={emp?.full_name || code}
          onClose={() => setPayOpen(false)}
          onDone={(message) => {
            setPayOpen(false)
            setNotice(message)
          }}
        />
      )}
      {downloadOpen && (
        <DownloadPayDialog
          who={emp?.full_name || 'this employee'}
          periodLabel={period?.label ?? ''}
          onClose={() => setDownloadOpen(false)}
          onConfirm={() => {
            setDownloadOpen(false)
            exportEmployee()
          }}
        />
      )}
      {incrementOpen && row && payslipRef && canIncrement && currentSalary !== null && (
        <SalaryIncrementDialog
          employeeRef={payslipRef}
          who={row.employee.full_name}
          payType={payType}
          currentSalary={currentSalary}
          currency={currency}
          planned={salary?.next ?? null}
          onClose={() => setIncrementOpen(false)}
          onDone={(message) => {
            setIncrementOpen(false)
            setNotice(message)
          }}
        />
      )}
      {salaryOpen && row && payslipRef && (
        <SalaryDialog
          title="Set salary"
          employeeRef={payslipRef}
          who={row.employee.full_name}
          currentType={payType}
          currentSalary={currentSalary}
          month={payslipMonth}
          currency={currency}
          onClose={() => setSalaryOpen(false)}
          onDone={(message) => {
            setSalaryOpen(false)
            setNotice(message)
          }}
        />
      )}
    </article>
  )
}
