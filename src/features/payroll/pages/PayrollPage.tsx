import { useEffect, useState } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import {
  AlertTriangleIcon,
  FileTextIcon,
  ClockIcon,
  PoundIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import { KpiCards, type Kpi } from '../../../components/ui/KpiCards.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { PAYROLL_MAX_PAGE_SIZE } from '../../../lib/api/payroll.ts'
import { PayrollExport } from '../components/PayrollExport.tsx'
import { PayrollPeriodPicker } from '../components/PayrollPeriodPicker.tsx'
import { PayrollSettingsDialog } from '../components/PayrollSettingsDialog.tsx'
import { PayrollTable } from '../components/PayrollTable.tsx'
import { PayrollToolbar } from '../components/PayrollToolbar.tsx'
import { toPayrollFilterParams, usePayroll } from '../hooks/usePayroll.ts'
import { periodQuery } from '../utils/format.ts'

const NOTICE_MS = 8000
const CARD =
  'border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1'
const SMALL_BUTTON =
  'border-border bg-bg text-text hover:border-accent inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

/**
 * HRMS → Payroll (administrators; the backend refuses anyone else with a 403 shown as its own message).
 * Figure cards from the answer's `totals`, the period bar (Month / Week, arrows, the backend's label),
 * the Orders-style filter card and a table with a row per employee. All hours, days and pay are
 * worked out by the backend; nothing is calculated here.
 */
export function PayrollPage() {
  const payroll = usePayroll()
  const { filters, data } = payroll
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  const totals = data?.totals
  const settings = data?.settings
  const period = data?.period
  const dash = '—'
  const cards: Kpi[] = [
    {
      label: 'Total employees',
      value: totals ? totals.employees.toLocaleString('en-GB') : dash,
      info: 'Employees in this payroll',
      icon: UsersIcon,
    },
    {
      label: 'Missing salary',
      value: totals ? totals.missing_salary.toLocaleString('en-GB') : dash,
      info: 'Employees with no salary saved, so no pay is worked out',
      icon: AlertTriangleIcon,
      tone: totals && totals.missing_salary > 0 ? 'warning' : 'default',
    },
    {
      label: 'Worked',
      value: totals?.worked || dash,
      info: 'Hours worked by everyone in this period',
      icon: ClockIcon,
    },
    {
      label: 'Overtime',
      value: totals?.overtime || dash,
      info: 'Overtime hours in this period',
      icon: ClockIcon,
    },
    {
      label: 'Total pay',
      value: totals?.total_pay_text || dash,
      info: 'What the backend worked out for this period',
      icon: PoundIcon,
      tone: 'good',
    },
  ]

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <HeaderRefresh visible refreshing={payroll.isFetching} onRefresh={payroll.retry} />
      <h1 className="sr-only">Payroll</h1>
      {settings && !settings.salaries_ready && (
        <div
          role="status"
          className="bg-warning-bg text-warning border-warning flex items-center gap-2.5 border px-3.5 py-2.5 text-[0.82rem]"
        >
          <AlertTriangleIcon width={18} height={18} className="shrink-0" />
          Salaries are not set up yet, so nobody has pay. Add each employee’s salary and
          salary type on their record.
        </div>
      )}
      {notice && <FormMessage tone="success">{notice}</FormMessage>}

      <KpiCards compact items={cards} />

      <PayrollExport
        params={toPayrollFilterParams(filters)}
        label={period?.label || 'payroll'}
        total={data?.total ?? 0}
      />

      <PayrollToolbar
        beforeFilters={
          <PayrollPeriodPicker
            kind={filters.period}
            label={period?.label ?? ''}
            dateFrom={period?.date_from ?? ''}
            onApply={(choice) => payroll.change(choice)}
          />
        }
        afterFilters={
          <button
            type="button"
            aria-haspopup="dialog"
            disabled={!settings}
            onClick={() => {
              setNotice(null)
              setSettingsOpen(true)
            }}
            className={`${SMALL_BUTTON} border-accent text-accent`}
          >
            <FileTextIcon width={16} height={16} />
            Payroll Rules &amp; Settings
          </button>
        }
        filters={filters}
        hasFilters={
          payroll.hasFilters || (filters.anchor !== '' && period?.is_current === false)
        }
        onChange={payroll.change}
        onReset={payroll.reset}
      />

      <section aria-label="Payroll" className={CARD}>
        <div
          aria-hidden="true"
          className={`bg-accent absolute inset-x-0 top-0 z-[2] h-0.5 transition-opacity duration-200 ${
            payroll.isFetching && !payroll.isPending
              ? 'animate-pulse opacity-100'
              : 'opacity-0'
          }`}
        />
        <HighlightQuery query={filters.search}>
          <PayrollTable
            items={data?.items ?? []}
            currency={settings?.currency || 'GBP'}
            isPending={payroll.isPending}
            error={payroll.error}
            hasFilters={payroll.hasFilters}
            isStale={payroll.isShowingPrevious}
            detailQuery={periodQuery(period)}
            sort={filters.sort}
            order={filters.order}
            onSort={(sort, order) => payroll.change({ sort, order })}
            onRetry={payroll.retry}
            onClearFilters={payroll.reset}
          />
        </HighlightQuery>
        {data && data.total > 0 && (
          <PaginationFooter
            page={data.page || filters.page}
            pageSize={filters.pageSize}
            total={data.total}
            totalPages={data.total_pages}
            sizes={[25, 50, 100, PAYROLL_MAX_PAGE_SIZE]}
            onPageChange={(page) => payroll.change({ page })}
            onPageSizeChange={(pageSize) => payroll.change({ pageSize })}
          />
        )}
      </section>

      {settingsOpen && settings && (
        <PayrollSettingsDialog
          settings={settings}
          onClose={() => setSettingsOpen(false)}
          onDone={(message) => {
            setSettingsOpen(false)
            setNotice(message)
          }}
        />
      )}
    </div>
  )
}
