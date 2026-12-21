import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { OpenTabsBar } from '../../../components/ui/OpenTabsBar.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  FileTextIcon,
  ClockIcon,
  PoundIcon,
  UsersIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { KpiCards, type Kpi } from '../../../components/ui/KpiCards.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { useAppSelector } from '../../../app/store/hooks.ts'
import { useAccess, useSeesAllPayroll } from '../../../hooks/useAccess.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { PAYROLL_MAX_PAGE_SIZE, type PayrollRow } from '../../../lib/api/payroll.ts'
import type { ConfirmRequest } from '../components/ConfirmPayDialog.tsx'
import { PayrollExport } from '../components/PayrollExport.tsx'
import { PayrollPeriodPicker } from '../components/PayrollPeriodPicker.tsx'
import { PayslipDialog } from '../components/PayslipDialog.tsx'
import { PayDialog } from '../components/PayslipDialogs.tsx'
import { ReasonButton } from '../components/ReasonButton.tsx'
import { PayrollSettingsDialog } from '../components/PayrollSettingsDialog.tsx'
import { PayrollTable } from '../components/PayrollTable.tsx'
import { PayrollToolbar } from '../components/PayrollToolbar.tsx'
import { useEmployeeTabs } from '../hooks/useEmployeeTabs.ts'
import {
  isDefaultPayrollPeriod,
  sentConfirmationKey,
  ukMonth,
  toPayrollFilterParams,
  useConfirmPayroll,
  usePaidMarks,
  usePayroll,
  useSentConfirmations,
} from '../hooks/usePayroll.ts'
import { PayrollEmployeePage } from './PayrollEmployeePage.tsx'
import { notSaved, rowConfirmation } from '../utils/confirmation.ts'
import { rowPayment } from '../utils/payslipView.ts'
import { minutesText, periodQuery } from '../utils/format.ts'
import { formatCurrency } from '../../../lib/format.ts'
import { Sensitive } from '../../../components/ui/Sensitive.tsx'

const NOTICE_MS = 8000
const LIST_PATH = '/hrms/payroll'
const employeePath = (id: string) => `${LIST_PATH}/${encodeURIComponent(id)}`
const CARD =
  'border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1'
const SMALL_BUTTON =
  'border-border bg-bg text-text hover:border-accent inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

/** What a tick remembers, so a person ticked on another page can still be confirmed or paid. */
interface TickedRow {
  name: string
  canConfirm: boolean
  confirmed: boolean
  paid: boolean
}
type Ticks = ReadonlyMap<string, TickedRow>
const NONE: Ticks = new Map()

const isConfirmed = (row: PayrollRow) => rowConfirmation(row)?.tone === 'confirmed'
/** The row's own payment status when it states one; otherwise `marked` (paid from this screen). */
const isPaid = (row: PayrollRow, marked = false) => {
  const status = rowPayment(row).status
  return status ? status === 'paid' : marked
}

const tickedRow = (row: PayrollRow): TickedRow => ({
  name: row.employee.full_name || row.employee.employee_code,
  canConfirm: row.can_confirm === true,
  confirmed: isConfirmed(row),
  paid: isPaid(row),
})

/** A line above the table: success lines go by themselves, warnings stay until dismissed. */
interface Notice {
  text: string
  sticky: boolean
}

/**
 * HRMS → Payroll. Those who see everyone's pay (`useSeesAllPayroll`) get the list; anyone else
 * gets only their own page, read only, and the list is never asked for.
 */
export function PayrollPage() {
  return useSeesAllPayroll() ? <TeamPayroll /> : <OwnPayroll />
}

const noName = () => {}

/** The signed-in person's own pay. Another employee's address goes back to it. */
function OwnPayroll() {
  const id = useAppSelector((state) => String(state.auth.session?.user.id ?? ''))
  const { '*': splat } = useParams()
  const asked = splat?.split('/')[0]
  if (asked && asked !== id) return <Navigate to={LIST_PATH} replace />
  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <PayrollEmployeePage key={id} employeeRef={id} onName={noName} own />
    </div>
  )
}

/**
 * HRMS → Payroll (administrators, HR, and Finance with view access only; the backend refuses anyone else with a 403 shown as its own message).
 * Figure cards from the answer's `totals`, the period bar (Month / Week, arrows, the backend's label),
 * the Orders-style filter card and a table with a row per employee. All hours, days and pay are
 * worked out by the backend; nothing is calculated here.
 *
 * An employee opens in this same page (`/hrms/payroll/:ref`) as a tab of their own; the list stays
 * mounted, hidden, so it keeps its period, filters and page.
 */
function TeamPayroll() {
  // `payroll.manage: false` (Finance): view and download only, of confirmed pay still to be paid.
  const { canManage } = useAccess('payroll')
  const payroll = usePayroll(!canManage)
  const { filters, data } = payroll
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  // The row whose payslip is being edited (months only: a payslip belongs to one month).
  const [payslipRow, setPayslipRow] = useState<PayrollRow | null>(null)
  // Ticked employees by ID, forgotten when the period, search or a filter changes — not the page,
  // and not the sort, which only puts the same people in another order.
  const tickKey = JSON.stringify({
    ...toPayrollFilterParams(filters),
    sort: undefined,
    order: undefined,
  })
  const [tick, setTick] = useState<{ key: string; rows: Ticks }>({ key: '', rows: NONE })
  const ticked = tick.key === tickKey ? tick.rows : NONE
  const tickedCodes = [...ticked.keys()]
  const setTicked = (change: (current: Ticks) => Ticks) =>
    setTick((current) => ({
      key: tickKey,
      rows: change(current.key === tickKey ? current.rows : NONE),
    }))
  // Who the open Mark as paid window is for, fixed when it opens: a refresh behind it must not
  // change who is paid after the question was read.
  const [paying, setPaying] = useState<string[] | null>(null)
  const paidMarks = usePaidMarks()
  const confirmWrite = useConfirmPayroll()
  const { sent, remember } = useSentConfirmations()
  // Why a confirmation was not saved, shown above the table (there is no window).
  const [problem, setProblem] = useState<string | null>(null)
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

  // A success line goes by itself; a problem stays until it is dismissed or the next action.
  const announce = (message: string) => {
    setProblem(null)
    setNotice({ text: message, sticky: false })
  }
  useEffect(() => {
    if (!notice || notice.sticky) return undefined
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  const totals = data?.totals
  const settings = data?.settings
  const period = data?.period
  // Confirming, paying and payslips act on the month the rows on screen are for: not while the
  // previous answer is still shown, nor while a week's rows are on screen after Month was chosen.
  const monthOnScreen =
    filters.period === 'month' &&
    (period?.kind || 'month') === 'month' &&
    !payroll.isShowingPrevious
  // A payslip is for one calendar month: the answer's own first day names it (YYYY-MM).
  const payslipMonth =
    monthOnScreen && /^\d{4}-\d{2}/.test(period?.date_from ?? '')
      ? (period?.date_from ?? '').slice(0, 7)
      : ''
  // Pay is confirmed and paid only for a month that is over (the backend's `is_current` says
  // which one is still running), as the pay columns are left out for the running one.
  const canSettle = monthOnScreen && period !== undefined && !period.is_current
  // The running month is not over, so a manager's list leaves the pay columns out.
  const hidePay =
    canManage &&
    (period
      ? period.kind === 'month' && period.is_current
      : filters.period === 'month' && (!filters.anchor || filters.anchor === ukMonth()))
  const toggleTick = (row: PayrollRow) =>
    setTicked((current) => {
      const next = new Map(current)
      const code = row.employee.employee_code
      if (!next.delete(code)) next.set(code, tickedRow(row))
      return next
    })
  const toggleTicks = (rows: PayrollRow[], on: boolean) =>
    setTicked((current) => {
      const next = new Map(current)
      for (const row of rows) {
        if (on) next.set(row.employee.employee_code, tickedRow(row))
        else next.delete(row.employee.employee_code)
      }
      return next
    })
  const sentKey = (code: string) =>
    sentConfirmationKey(period?.kind ?? '', period?.date_from ?? '', code)
  // A row that states its own confirmation wins, except while ours is still being saved.
  const items = (data?.items ?? []).map((row) => {
    const mine = sent[sentKey(row.employee.employee_code)]
    if (!mine || (!mine.saving && rowConfirmation(row))) return row
    return {
      ...row,
      confirmation: mine.status,
      confirmation_status: undefined,
      confirmation_label: undefined,
      changed_since_confirmation: false,
      needs_reconfirm: false,
    }
  })
  const rowsByCode = new Map(items.map((row) => [row.employee.employee_code, row]))
  // Where each ticked person stands, on this page or another. A row on screen has the latest
  // word; one ticked on another page is what it said when it was ticked, or what we confirmed
  // for it since.
  const tickedState = [...ticked].map(([code, saved]) => {
    const row = rowsByCode.get(code)
    const mine = sent[sentKey(code)]
    return {
      code,
      name: row?.employee.full_name || saved.name,
      canConfirm: row ? row.can_confirm === true : saved.canConfirm,
      confirmed: row
        ? isConfirmed(row)
        : saved.confirmed || (mine?.status === 'confirmed' && !mine.saving),
      paid: row
        ? isPaid(row, paidMarks.isMarked(payslipMonth, code))
        : saved.paid || paidMarks.isMarked(payslipMonth, code),
    }
  })
  // Someone whose confirmation is still on its way is never sent a second time.
  const inFlight = (code: string) => sent[sentKey(code)]?.saving === true
  // Step 1, Yes, confirm: the ticked people not confirmed yet that the API allows (a row it
  // doesn't mark `true` is left out of the request).
  const toConfirm: ConfirmRequest = {
    status: 'confirmed',
    employees: tickedState
      .filter((item) => item.canConfirm && !item.confirmed && !inFlight(item.code))
      .map(({ code, name }) => ({ code, name })),
  }
  // Step 2, Mark as paid: only once confirmed, and not paid already.
  const toPay = tickedState
    .filter((item) => item.confirmed && !item.paid)
    .map((item) => item.code)
  const paidTicked = tickedState.filter((item) => item.paid).length
  const monthName = period?.label || 'this month'
  // Why Mark as paid is off, shown on hover and under it.
  const payReason =
    toPay.length > 0
      ? confirmWrite.isSaving
        ? 'Wait until the confirmation is saved.'
        : null
      : paidTicked > 0 && paidTicked === tickedState.length
        ? paidTicked === 1
          ? `Already marked as paid for ${monthName}.`
          : `All ${paidTicked} are already marked as paid for ${monthName}.`
        : paidTicked > 0
          ? `${paidTicked} already paid. Confirm the others first, then mark them as paid.`
          : 'Confirm first, then mark as paid.'
  // Some of the ticked are paid already: they are left out of the payment.
  const paidLeftOut =
    toPay.length > 0 && paidTicked > 0
      ? `${paidTicked} already paid ${paidTicked === 1 ? 'is' : 'are'} left out.`
      : null
  /**
   * Sends at once, with no question; the row shows Yes first and goes back only if it can't be
   * saved. Where the backend asks for its warnings to be accepted (`can_accept`), the same
   * request is sent once more with `accept_warnings`, and the reasons are shown afterwards. What
   * the first request saved stays saved even if the second one fails.
   */
  async function sendConfirmation(request: ConfirmRequest) {
    if (!period || !canSettle) return
    const month = period.date_from.slice(0, 7)
    const codes = request.employees
      .map((item) => item.code)
      .filter((code) => code !== '' && !inFlight(code))
    if (codes.length === 0) return
    const { status } = request
    setNotice(null)
    setProblem(null)
    remember(codes.map(sentKey), { status, saving: true })
    try {
      const first = await confirmWrite.save({ month, employees: codes, status })
      const firstLeft = notSaved(first, codes)
      const saved = codes.filter((code) => !firstLeft.unsaved.includes(code))
      const unsaved = firstLeft.unsaved.filter(
        (code) => !firstLeft.acceptable.includes(code),
      )
      let message = first.message
      const reasons = [...first.warnings]
      if (firstLeft.acceptable.length) {
        try {
          const second = await confirmWrite.save({
            month,
            employees: firstLeft.acceptable,
            status,
            accept_warnings: true,
          })
          const secondLeft = notSaved(second, firstLeft.acceptable)
          saved.push(
            ...firstLeft.acceptable.filter((code) => !secondLeft.unsaved.includes(code)),
          )
          unsaved.push(...secondLeft.unsaved)
          message = second.message || message
          reasons.push(...second.warnings.filter((line) => !reasons.includes(line)))
        } catch (error) {
          unsaved.push(...firstLeft.acceptable)
          reasons.push(toUserMessage(error))
        }
      }
      remember(saved.map(sentKey), { status, saving: false })
      remember(unsaved.map(sentKey), null)
      const text = [message, ...reasons].filter(Boolean).join(' ')
      if (saved.length === 0) {
        setProblem(text || 'Nothing was saved.')
        return
      }
      // Everyone stays ticked: the confirmed ones for Mark as paid, the rest to try again.
      if (unsaved.length)
        setProblem(
          [
            `Saved for ${saved.length} of ${codes.length}.`,
            text || 'The rest were not saved.',
          ]
            .filter(Boolean)
            .join(' '),
        )
      // Accepted warnings are worth reading: they stay until dismissed.
      else setNotice({ text: text || 'Saved.', sticky: reasons.length > 0 })
    } catch (error) {
      remember(codes.map(sentKey), null)
      setProblem(toUserMessage(error))
    }
  }
  const counted = (value: unknown) =>
    typeof value === 'number' ? value.toLocaleString('en-GB') : null
  const confirmedCount = counted(totals?.confirmed)
  const notConfirmedCount = counted(totals?.not_confirmed)
  // A dash only until the first answer; after that a figure the backend left out is 0.
  const dash = '—'
  const noTime = minutesText(0)
  const noMoney = formatCurrency(0, settings?.currency || 'GBP')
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
      value: totals ? totals.worked || noTime : dash,
      info: 'Hours worked by everyone in this period',
      icon: ClockIcon,
    },
    {
      label: 'Overtime',
      value: totals ? totals.overtime || noTime : dash,
      info: 'Overtime hours in this period',
      icon: ClockIcon,
    },
    {
      label: 'Total pay',
      value: (
        <Sensitive label="total pay">
          {totals ? totals.total_pay_text || noMoney : dash}
        </Sensitive>
      ),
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
        {notice && (
          <div className="flex items-start gap-1">
            <div className="min-w-0 flex-1">
              <FormMessage tone="success">{notice.text}</FormMessage>
            </div>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => setNotice(null)}
              className="text-text-muted hover:text-text shrink-0 cursor-pointer border-none bg-transparent p-2"
            >
              <XIcon width={16} height={16} />
            </button>
          </div>
        )}
        {problem && (
          <div className="flex items-start gap-1">
            <div className="min-w-0 flex-1">
              <FormMessage tone="error">{problem}</FormMessage>
            </div>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => setProblem(null)}
              className="text-text-muted hover:text-text shrink-0 cursor-pointer border-none bg-transparent p-2"
            >
              <XIcon width={16} height={16} />
            </button>
          </div>
        )}

        <KpiCards compact items={cards} />

        <PayrollExport
          params={toPayrollFilterParams(filters)}
          label={period?.label || 'payroll'}
          total={data?.total ?? 0}
          selected={tickedCodes}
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
          // Another week or month counts too: Clear All returns to last month.
          hasFilters={payroll.hasFilters || !isDefaultPayrollPeriod(filters)}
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
              {canManage && monthOnScreen && !canSettle && period && (
                <span className="text-text-muted text-[0.78rem]">
                  Pay can be confirmed once {period.label || 'this month'} is over.
                </span>
              )}
              {canManage && canSettle && (
                <>
                  <button
                    type="button"
                    disabled={
                      !period || toConfirm.employees.length === 0 || confirmWrite.isSaving
                    }
                    onClick={() => void sendConfirmation(toConfirm)}
                    className={`${SMALL_BUTTON} bg-accent text-accent-contrast border-transparent`}
                  >
                    <CheckCircleIcon width={16} height={16} />
                    Yes, confirm ({toConfirm.employees.length})
                  </button>
                  {payslipMonth && (
                    <>
                      <ChevronRightIcon
                        width={16}
                        height={16}
                        aria-hidden="true"
                        className="text-text-muted"
                      />
                      <ReasonButton
                        reason={payReason}
                        opensDialog
                        onClick={() => {
                          setNotice(null)
                          setPaying(toPay)
                        }}
                        className={`${SMALL_BUTTON} ${toPay.length > 0 ? 'bg-accent text-accent-contrast border-transparent' : ''}`}
                      >
                        <PoundIcon width={16} height={16} />
                        Mark as paid ({toPay.length})
                      </ReasonButton>
                      {/* The same words the button says on hover, for a touch screen (read once). */}
                      {(payReason ?? paidLeftOut) && (
                        <span
                          aria-hidden={payReason ? true : undefined}
                          className="text-text-muted text-[0.78rem]"
                        >
                          {payReason ?? paidLeftOut}
                        </span>
                      )}
                    </>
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
              items={items}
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
              hidePay={hidePay}
              onConfirm={
                period && canManage && canSettle
                  ? (row) =>
                      void sendConfirmation({
                        status: 'confirmed',
                        employees: [
                          {
                            code: row.employee.employee_code,
                            name: row.employee.full_name || row.employee.employee_code,
                          },
                        ],
                      })
                  : undefined
              }
              selected={new Set(tickedCodes)}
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

      {paying && payslipMonth && canSettle && (
        <PayDialog
          month={payslipMonth}
          monthLabel={period?.label ?? ''}
          employees={paying}
          who={
            paying.length === 1
              ? (tickedState.find((item) => item.code === paying[0])?.name ??
                'the selected employee')
              : `${paying.length} employees`
          }
          onClose={() => setPaying(null)}
          onDone={(message) => {
            setPaying(null)
            setTicked(() => NONE)
            announce(message)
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
            announce(message)
          }}
        />
      )}

      {settingsOpen && settings && (
        <PayrollSettingsDialog
          settings={settings}
          onClose={() => setSettingsOpen(false)}
          onDone={(message) => {
            setSettingsOpen(false)
            announce(message)
          }}
        />
      )}
    </div>
  )
}
