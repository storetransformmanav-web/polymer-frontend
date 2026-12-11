import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  DetailsHeader,
  HeaderChip,
  HeaderTile,
  StatusPill,
} from '../../../components/ui/DetailsHeader.tsx'
import { ExportButton, ExportStatus } from '../../../components/ui/ExportControls.tsx'
import { useCsvExport } from '../../../hooks/useCsvExport.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import {
  FileTextIcon,
  ListIcon,
  CalendarIcon,
  ClockIcon,
  InfoIcon,
  PoundIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import { KpiCards, type Kpi } from '../../../components/ui/KpiCards.tsx'
import { PAYROLL_PERIODS, type PayrollPeriodKind } from '../../../lib/api/payroll.ts'
import { formatCurrency } from '../../../lib/format.ts'
import { PayrollBreakdown } from '../components/PayrollTable.tsx'
import { PayrollPeriodPicker } from '../components/PayrollPeriodPicker.tsx'
import { PayrollDaysTable } from '../components/PayrollDaysTable.tsx'
import { useEmployeePayroll } from '../hooks/useEmployeePayroll.ts'
import { minutesText, withoutSummaryRows } from '../utils/format.ts'

const CARD =
  'border-border bg-bg flex shrink-0 flex-col overflow-hidden rounded-2xl border'
const NAV_BUTTON =
  'border-border bg-bg text-text hover:border-accent inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

/**
 * One employee's payroll (`/hrms/payroll/:ref`, opened by their name in the payroll list): who they are,
 * the figures of the period, how the pay is made up and every day with its hours, leave and what it earned or
 * had deducted. The period lives in the address (`?period=month&month=2026-12`), so Back and a reload keep it.
 * Every figure is the backend's.
 */
export function PayrollEmployeePage() {
  const { ref = '' } = useParams()
  const navigate = useNavigate()
  const [search, setSearch] = useSearchParams()
  const kind: PayrollPeriodKind =
    PAYROLL_PERIODS.find((p) => p === search.get('period')) ?? 'month'
  const month = search.get('month') ?? undefined
  const week = search.get('week') ?? undefined
  const payroll = useEmployeePayroll(ref, {
    period: kind,
    ...(kind === 'month' && month ? { month } : {}),
    ...(kind === 'week' && week ? { week } : {}),
  })
  const { data } = payroll
  const row = data?.row
  const period = data?.period
  const currency = data?.settings.currency || 'GBP'
  const dash = '—'
  const csv = useCsvExport()
  const queryParams = {
    period: kind,
    ...(kind === 'month' && month ? { month } : {}),
    ...(kind === 'week' && week ? { week } : {}),
  }
  const exportEmployee = () =>
    void csv.start({
      read: async (signal) =>
        withoutSummaryRows(await api.hr.exportEmployeePayroll(ref, queryParams, signal)),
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
  const [tab, setTab] = useState<'overview' | 'days'>('overview')

  const goTo = (changes: { period: PayrollPeriodKind; anchor: string }) => {
    const next = new URLSearchParams()
    next.set('period', changes.period)
    if (changes.anchor)
      next.set(changes.period === 'month' ? 'month' : 'week', changes.anchor)
    setSearch(next)
  }

  const cards: Kpi[] = [
    {
      label: 'Total pay',
      value: row?.pay?.total_pay_text || dash,
      info: 'What the backend worked out for this period',
      icon: PoundIcon,
      tone: row?.pay ? 'good' : 'warning',
    },
    {
      label: 'Worked',
      value: row?.worked || dash,
      info: 'Hours worked from attendance',
      icon: ClockIcon,
    },
    {
      label: 'Expected',
      value: row?.expected || dash,
      info: 'Hours expected on the working days so far',
      icon: CalendarIcon,
    },
    {
      label: 'Overtime',
      value: row?.overtime || dash,
      info: 'Hours over the expected day plus grace',
      icon: ClockIcon,
    },
    {
      label: 'Days present',
      value: row ? `${row.present_days} / ${row.working_days}` : dash,
      info: 'Days worked out of the working days',
      icon: UsersIcon,
    },
  ]

  const facts: [string, string][] = row
    ? [
        ['Salary', row.salary_text || '—'],
        ['Salary type', row.salary_type || '—'],
        [
          'Hourly rate',
          row.hourly_rate != null ? formatCurrency(row.hourly_rate, currency) : '—',
        ],
        [
          'Pay for the period',
          row.period_salary != null ? formatCurrency(row.period_salary, currency) : '—',
        ],
        ['Day rate', row.day_rate != null ? formatCurrency(row.day_rate, currency) : '—'],
        ['Regular hours', minutesText(row.regular_minutes)],
        ['Paid leave hours', minutesText(row.paid_leave_minutes)],
      ]
    : []

  const tabs = [
    { id: 'overview' as const, label: 'Overview', icon: FileTextIcon },
    { id: 'days' as const, label: 'Days', icon: ListIcon, count: data?.days.length },
  ]
  const idPrefix = 'payroll-employee'

  const periodControls = (
    <PayrollPeriodPicker
      kind={kind}
      label={period?.label ?? ''}
      dateFrom={period?.date_from ?? ''}
      onApply={goTo}
    />
  )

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
        visual={<HeaderTile>{row?.employee.initials || '–'}</HeaderTile>}
        title={row?.employee.full_name || 'Employee payroll'}
        status={
          row && !row.is_active ? (
            <StatusPill label="Inactive" tone="neutral" />
          ) : undefined
        }
        chips={
          row ? (
            <>
              {row.employee.employee_code && (
                <HeaderChip label="Employee code">
                  {row.employee.employee_code}
                </HeaderChip>
              )}
              {row.employee.role_label && (
                <HeaderChip icon={UsersIcon} label="Role">
                  {row.employee.role_label}
                </HeaderChip>
              )}
              {(row.employee.position || row.employee.department) && (
                <HeaderChip label="Position">
                  {[row.employee.position, row.employee.department]
                    .filter(Boolean)
                    .join(' · ')}
                </HeaderChip>
              )}
              {row.employee.schedule?.label && (
                <HeaderChip icon={ClockIcon} label="Schedule">
                  {row.employee.schedule.label}
                </HeaderChip>
              )}
              {period?.is_current && (
                <HeaderChip icon={InfoIcon} label="Period">
                  Figures so far
                </HeaderChip>
              )}
            </>
          ) : undefined
        }
        actions={
          <>
            <div className="max-w-[14rem] min-w-0">
              <ExportStatus
                state={csv.state}
                onCancel={csv.cancel}
                onDismiss={csv.dismiss}
              />
            </div>
            <ExportButton
              opensDialog={false}
              disabled={!row || csv.state.status === 'running'}
              onClick={exportEmployee}
            />
            {periodControls}
          </>
        }
        onBack={() => navigate('/hrms/payroll')}
        backLabel="Back to payroll"
      />

      <div
        role="tablist"
        aria-label="Sections"
        className="border-border mx-4 flex shrink-0 [scrollbar-width:none] gap-1 overflow-x-auto border-b sm:mx-5 [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((item) => {
          const selected = item.id === tab
          return (
            <button
              key={item.id}
              id={`${idPrefix}-tab-${item.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`${idPrefix}-tabpanel`}
              onClick={() => setTab(item.id)}
              className={`-mb-px flex shrink-0 cursor-pointer items-center gap-2 border-0 border-b-2 bg-transparent px-4 py-3 text-[0.88rem] font-semibold whitespace-nowrap transition-colors ${
                selected
                  ? 'border-accent text-accent'
                  : 'text-text-muted hover:text-text border-transparent'
              }`}
            >
              <item.icon width={17} height={17} />
              {item.label}
              {item.count !== undefined && (
                <span className="bg-surface text-text-muted border-border rounded-full border px-1.5 py-0.5 text-[0.68rem] font-bold">
                  {item.count.toLocaleString('en-GB')}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div
        id={`${idPrefix}-tabpanel`}
        role="tabpanel"
        aria-labelledby={`${idPrefix}-tab-${tab}`}
        className="flex flex-col gap-3 p-3 sm:p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
      >
        {tab === 'overview' ? (
          <>
            <KpiCards compact items={cards} />
            {row && (
              <div className="grid items-start gap-3 lg:grid-cols-[1fr_20rem]">
                <PayrollBreakdown row={row} currency={currency} className="m-0" />
                <section aria-label="Pay facts" className={`${CARD} px-4 py-3`}>
                  <h2 className="text-text-muted m-0 mb-2 text-[0.7rem] font-bold tracking-wide uppercase">
                    Pay facts
                  </h2>
                  <dl className="m-0 text-[0.82rem]">
                    {facts.map(([label, value]) => (
                      <div
                        key={label}
                        className="border-border flex justify-between gap-3 border-b py-1.5 last:border-b-0"
                      >
                        <dt className="text-text-muted">{label}</dt>
                        <dd className="m-0 font-semibold capitalize tabular-nums">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              </div>
            )}
          </>
        ) : (
          <section
            aria-label="Days"
            className="border-border flex min-h-[20rem] flex-col overflow-hidden rounded-xl border lg:min-h-0 lg:flex-1"
          >
            {payroll.isPending ? (
              <div className="flex flex-col gap-2 p-4" aria-busy="true">
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className="bg-border h-6 animate-pulse rounded" />
                ))}
              </div>
            ) : (
              <PayrollDaysTable
                days={data?.days ?? []}
                currency={currency}
                isStale={payroll.isShowingPrevious}
              />
            )}
          </section>
        )}
      </div>
    </article>
  )
}
