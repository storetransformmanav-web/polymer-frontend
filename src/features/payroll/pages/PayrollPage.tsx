import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { OpenTabsBar } from '../../../components/ui/OpenTabsBar.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ClockIcon,
  PoundIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import { KpiCards, type Kpi } from '../../../components/ui/KpiCards.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { useAccess } from '../../../hooks/useAccess.ts'
import { PAYROLL_MAX_PAGE_SIZE, type PayrollRow } from '../../../lib/api/payroll.ts'
import { ConfirmPayDialog, type ConfirmRequest } from '../components/ConfirmPayDialog.tsx'
import { PayrollExport } from '../components/PayrollExport.tsx'
import { StaffImport } from '../components/StaffImport.tsx'
import { PayrollPeriodPicker } from '../components/PayrollPeriodPicker.tsx'
import { PayslipDialog } from '../components/PayslipDialog.tsx'
import { PayDialog } from '../components/PayslipDialogs.tsx'
import { PayrollSettingsDialog } from '../components/PayrollSettingsDialog.tsx'
import { PayrollTable } from '../components/PayrollTable.tsx'
import { PayrollToolbar } from '../components/PayrollToolbar.tsx'
import { useEmployeeTabs } from '../hooks/useEmployeeTabs.ts'
import {
  DEFAULT_PAYROLL_FILTERS,
  toPayrollFilterParams,
  usePayroll,
} from '../hooks/usePayroll.ts'
import { PayrollEmployeePage } from './PayrollEmployeePage.tsx'
import { periodQuery } from '../utils/format.ts'

const NOTICE_MS = 8000
const LIST_PATH = '/hrms/payroll'
const employeePath = (id: string) => `${LIST_PATH}/${encodeURIComponent(id)}`
const CARD =
  'border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1'
const SMALL_BUTTON =
  'border-border bg-bg text-text hover:border-accent inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

const NONE: ReadonlySet<string> = new Set()

/**
 * HRMS → Payroll (administrators, HR, and Finance with view access only; the backend refuses anyone else with a 403 shown as its own message).
 * Figure cards from the answer's `totals`, the period bar (Month / Week, arrows, the backend's label),
 * the Orders-style filter card and a table with a row per employee. All hours, days and pay are
 * worked out by the backend; nothing is calculated here.
 *
 * An employee opens in this same page (`/hrms/payroll/:ref`) as a tab of their own; the list stays
 * mounted, hidden, so it keeps its period, filters and page.
 */
export function PayrollPage() {
  const payroll = usePayroll()
  const { filters, data } = payroll
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  // The row whose payslip is being edited (months only: a payslip belongs to one month).
  const [payslipRow, setPayslipRow] = useState<PayrollRow | null>(null)
  // `payroll.manage: false` (Finance): view and download only.
  const { canManage } = useAccess('payroll')
  // Ticked employee IDs, forgotten when the period, search or a filter changes (not the page).
  const tickKey = JSON.stringify(toPayrollFilterParams(filters))
  const [tick, setTick] = useState({ key: '', codes: NONE })
  const ticked = tick.key === tickKey ? tick.codes : NONE
  const setTicked = (change: (current: ReadonlySet<string>) => ReadonlySet<string>) =>
    setTick((current) => ({
      key: tickKey,
      codes: change(current.key === tickKey ? current.codes : NONE),
    }))
  const [paying, setPaying] = useState(false)
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null)
  const navigate = useNavigate()
  const { '*': splat } = useParams()
  const { search } = useLocation()
  const activeRef = splat?.split('/')[0] || null
  const { tabs, openTab, nameTab, closeTab, clearTabs } = useEmployeeTabs()

  // Every opened employee gets a tab, also one reached by a bare address.
  useEffect(() => {
    if (activeRef) openTab(activeRef, search)
  }, [activeRef, search, openTab])

  const showEmployee = (id: string) => {
    const tab = tabs.find((item) => item.id === id)
    void navigate(`${employeePath(id)}${tab?.search ?? ''}`)
  }

  function closeEmployee(id: string) {
    const index = tabs.findIndex((tab) => tab.id === id)
    const neighbour = tabs[index + 1] ?? tabs[index - 1]
    closeTab(id)
    if (id !== activeRef) return
    if (neighbour) showEmployee(neighbour.id)
    else void navigate(LIST_PATH)
  }

  /** The name on a tab: from the employee's page, else the list's own row. */
  const tabName = (id: string) =>
    data?.items.find((row) => (row.employee.user_id || row.employee.employee_code) === id)
      ?.employee.full_name

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  const totals = data?.totals
  const settings = data?.settings
  const period = data?.period
  // A payslip is for one calendar month: the answer's own first day names it (YYYY-MM).
  const payslipMonth =
    filters.period === 'month' && /^\d{4}-\d{2}/.test(period?.date_from ?? '')
      ? (period?.date_from ?? '').slice(0, 7)
      : ''
  const toggleTick = (code: string) =>
    setTicked((current) => {
      const next = new Set(current)
      if (!next.delete(code)) next.add(code)
      return next
    })
  const toggleTicks = (codes: string[], on: boolean) =>
    setTicked((current) => {
      const next = new Set(current)
      for (const code of codes) {
        if (on) next.add(code)
        else next.delete(code)
      }
      return next
    })
  const rowsByCode = new Map(
    (data?.items ?? []).map((row) => [row.employee.employee_code, row]),
  )
  // Only what the API allows: a row it marks `false` is left out of the request.
  const askFor = (status: ConfirmRequest['status']): ConfirmRequest => ({
    status,
    employees: [...ticked]
      .filter((code) => {
        const row = rowsByCode.get(code)
        return (status === 'confirmed' ? row?.can_confirm : row?.can_undo) !== false
      })
      .map((code) => ({
        code,
        name: rowsByCode.get(code)?.employee.full_name || code,
      })),
  })
  const toConfirm = askFor('confirmed')
  const toUndo = askFor('not_confirmed')
  const openConfirm = (request: ConfirmRequest) => {
    setNotice(null)
    setConfirmRequest(request)
  }
  const counted = (value: unknown) =>
    typeof value === 'number' ? value.toLocaleString('en-GB') : null
  const confirmedCount = counted(totals?.confirmed)
  const notConfirmedCount = counted(totals?.not_confirmed)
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
  // Only when the backend counts them.
  if (confirmedCount !== null)
    cards.push({
      label: 'Confirmed',
      value: confirmedCount,
      info: 'Employees whose pay is confirmed',
      icon: CheckCircleIcon,
    })
  if (notConfirmedCount !== null && canManage)
    cards.push({
      label: 'Not confirmed',
      value: notConfirmedCount,
      info: 'Employees whose pay is still to be confirmed',
      icon: AlertTriangleIcon,
    })

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <HeaderRefresh
        visible={!activeRef}
        refreshing={payroll.isFetching}
        onRefresh={payroll.retry}
      />
      <OpenTabsBar
        tabs={tabs.map((tab) => ({
          id: tab.id,
          label: tab.name ?? tabName(tab.id) ?? `${tab.id.slice(0, 8)}…`,
        }))}
        activeId={activeRef}
        navLabel="Open employees"
        listLabel="All Employees"
        kind="Employee"
        historyLabel="Opened employees"
        icon={UsersIcon}
        onShowList={() => void navigate(LIST_PATH)}
        onSelect={showEmployee}
        onClose={closeEmployee}
        onClear={() => {
          clearTabs()
          if (activeRef) void navigate(LIST_PATH)
        }}
      />

      {activeRef && (
        <PayrollEmployeePage key={activeRef} employeeRef={activeRef} onName={nameTab} />
      )}

      <div className={activeRef ? 'hidden' : 'flex flex-col gap-4 lg:min-h-0 lg:flex-1'}>
        {!activeRef && <h1 className="sr-only">Payroll</h1>}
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

        {canManage && <StaffImport visible={!activeRef} />}

        <PayrollExport
          params={toPayrollFilterParams(filters)}
          label={period?.label || 'payroll'}
          total={data?.total ?? 0}
          selected={[...ticked]}
          visible={!activeRef}
        />

        <PayrollToolbar
          beforeFilters={
            <PayrollPeriodPicker
              kind={filters.period}
              label={period?.label ?? ''}
              dateFrom={period?.date_from ?? ''}
              dateTo={period?.date_to ?? ''}
              onApply={(choice) => payroll.change(choice)}
            />
          }
          afterFilters={
            <>
              {canManage && (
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
              )}
            </>
          }
          filters={filters}
          // Another week or month counts too: Clear All returns to this month.
          hasFilters={
            payroll.hasFilters ||
            filters.period !== DEFAULT_PAYROLL_FILTERS.period ||
            (filters.anchor !== '' && period?.is_current === false)
          }
          onChange={payroll.change}
          onReset={payroll.reset}
          canManage={canManage}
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
          {ticked.size > 0 && (
            <div className="border-border bg-accent-tint/60 flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2">
              <span className="text-[0.85rem] font-bold">{ticked.size} selected</span>
              {canManage && (
                <>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    disabled={!period || toConfirm.employees.length === 0}
                    onClick={() => openConfirm(toConfirm)}
                    className={`${SMALL_BUTTON} bg-accent text-accent-contrast border-transparent`}
                  >
                    <CheckCircleIcon width={16} height={16} />
                    Confirm
                  </button>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    disabled={!period || toUndo.employees.length === 0}
                    onClick={() => openConfirm(toUndo)}
                    className={SMALL_BUTTON}
                  >
                    Set to Not confirmed
                  </button>
                  {payslipMonth && (
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => {
                        setNotice(null)
                        setPaying(true)
                      }}
                      className={SMALL_BUTTON}
                    >
                      Mark as paid ({ticked.size})
                    </button>
                  )}
                </>
              )}
              <button
                type="button"
                onClick={() => setTicked(() => NONE)}
                className={SMALL_BUTTON}
              >
                Clear selection
              </button>
            </div>
          )}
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
              canManage={canManage}
              selected={ticked}
              onToggle={toggleTick}
              onToggleAll={toggleTicks}
              onEditPayslip={
                payslipMonth && canManage
                  ? (row) => {
                      setNotice(null)
                      setPayslipRow(row)
                    }
                  : undefined
              }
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
      </div>

      {paying && payslipMonth && (
        <PayDialog
          month={payslipMonth}
          monthLabel={period?.label ?? ''}
          employees={[...ticked]}
          who={ticked.size === 1 ? 'the selected employee' : `${ticked.size} employees`}
          onClose={() => setPaying(false)}
          onDone={(message) => {
            setPaying(false)
            setTicked(() => NONE)
            setNotice(message)
          }}
        />
      )}

      {confirmRequest && period && (
        <ConfirmPayDialog
          request={confirmRequest}
          period={filters.period}
          dateFrom={period.date_from}
          periodLabel={period.label}
          onClose={() => setConfirmRequest(null)}
          onDone={(message) => {
            setConfirmRequest(null)
            setTicked(() => NONE)
            setNotice(message || 'Saved.')
          }}
        />
      )}

      {payslipRow && payslipMonth && (
        <PayslipDialog
          row={payslipRow}
          month={payslipMonth}
          monthLabel={period?.label ?? ''}
          currency={settings?.currency || 'GBP'}
          onClose={() => setPayslipRow(null)}
          onDone={(message) => {
            setPayslipRow(null)
            setNotice(message)
          }}
        />
      )}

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
