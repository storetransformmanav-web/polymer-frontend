import { useState } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { DownloadIcon } from '../../../components/ui/icons.tsx'
import { downloadBlob } from '../../../lib/download.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { PayrollRow } from '../../../lib/api/payroll.ts'
import type { PayslipLine } from '../../../lib/api/payslips.ts'
import { formatCurrency } from '../../../lib/format.ts'
import { usePayslip } from '../hooks/usePayroll.ts'
import { PayDialog, ReopenDialog } from './PayslipDialogs.tsx'
import { PayslipDialog } from './PayslipDialog.tsx'
import { formatDay, paymentTone } from '../utils/payslipView.ts'

const BUTTON =
  'border-border bg-bg text-text hover:border-accent inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const SOLID =
  'bg-accent text-accent-contrast hover:bg-accent-hover inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border-none px-3 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

function LinesTable({
  title,
  lines,
  total,
  totalLabel,
  currency,
}: {
  title: string
  lines: PayslipLine[]
  total: string
  totalLabel: string
  currency: string
}) {
  return (
    <section
      aria-label={title}
      className="border-border bg-bg flex min-w-0 flex-col overflow-hidden rounded-2xl border"
    >
      <h3 className="bg-table-head border-border-strong m-0 border-b px-4 py-2.5 text-[0.78rem] font-bold tracking-wide uppercase">
        {title}
      </h3>
      <ul className="m-0 list-none p-0">
        {lines.length === 0 && (
          <li className="text-text-muted px-4 py-3 text-[0.84rem]">Nothing here.</li>
        )}
        {lines.map((line, index) => (
          <li
            key={`${line.key}-${index}`}
            className="border-border flex items-start justify-between gap-4 border-b px-4 py-2 text-[0.84rem]"
          >
            <span className="min-w-0">
              <span className="block">{line.label}</span>
              {line.detail && (
                <span className="text-text-muted block text-[0.74rem]">
                  {line.detail}
                </span>
              )}
            </span>
            <span className="tabular-nums">{formatCurrency(line.amount, currency)}</span>
          </li>
        ))}
      </ul>
      <div className="bg-accent-tint mt-auto flex justify-between px-4 py-2.5 text-[0.86rem] font-bold">
        <span>{totalLabel}</span>
        <span className="tabular-nums">{total}</span>
      </div>
    </section>
  )
}

/**
 * One employee's payslip for one month: the payments and deductions, the net pay and who paid
 * it. Every figure, status and button comes from `GET /hr/payroll/payslips/{ref}`: Edit amounts
 * and Mark as paid for a pending month, Reopen for a paid one — hidden only when the backend
 * says `can_edit` / `can_pay` / `can_reopen` is false.
 */
export function PayslipPanel({
  row,
  month,
  monthLabel,
  currency,
  onNotice,
}: {
  row: PayrollRow
  month: string
  monthLabel: string
  currency: string
  onNotice: (message: string) => void
}) {
  const ref = row.employee.employee_code || row.employee.user_id
  const slip = usePayslip(ref, month)
  const [dialog, setDialog] = useState<'edit' | 'pay' | 'reopen' | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

  const payslip = slip.payslip
  const pay = payslip?.pay ?? null
  const paid = payslip?.status === 'paid'
  const canEdit = !paid && payslip?.can_edit !== false
  const canPay = !paid && payslip?.can_pay !== false
  const canReopen = paid && payslip?.can_reopen !== false

  async function download() {
    setFileError(null)
    setDownloading(true)
    try {
      const file = await api.hr.payslipPdf(ref, month)
      downloadBlob(file.filename || `payslip_${ref}_${month}.pdf`, file.blob)
    } catch (error) {
      setFileError(toUserMessage(error))
    } finally {
      setDownloading(false)
    }
  }

  if (!/^\d{4}-\d{2}$/.test(month)) {
    return (
      <p className="text-text-muted m-0 p-6 text-center text-[0.9rem]">
        Choose a month to see its payslip.
      </p>
    )
  }
  if (slip.isPending) {
    return (
      <div className="flex flex-col gap-2 p-4" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="bg-border h-6 animate-pulse rounded" />
        ))}
      </div>
    )
  }
  if (slip.error) {
    return (
      <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-10 text-center text-[0.9rem]">
        <p className="m-0">{slip.error}</p>
        <button type="button" onClick={slip.retry} className={BUTTON}>
          Try again
        </button>
      </div>
    )
  }
  if (!payslip) {
    return (
      <p className="text-text-muted m-0 p-6 text-center text-[0.9rem]">
        {slip.message || 'There is no payslip for this month.'}
      </p>
    )
  }

  const who = row.employee.full_name
  const label = payslip.month_label || monthLabel
  const text = (value: string, number: number) =>
    value || formatCurrency(number, currency)

  return (
    <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="m-0 text-[0.98rem] font-bold">{label}</h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[0.72rem] font-bold ${paymentTone(payslip.status)}`}
        >
          {payslip.status_label || payslip.status || 'No status'}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={downloading}
            onClick={() => void download()}
            className={BUTTON}
          >
            <DownloadIcon width={15} height={15} />
            {downloading ? 'Preparing…' : 'Download PDF'}
          </button>
          {canEdit && (
            <button type="button" onClick={() => setDialog('edit')} className={BUTTON}>
              Edit amounts
            </button>
          )}
          {canPay && (
            <button type="button" onClick={() => setDialog('pay')} className={SOLID}>
              Mark as paid
            </button>
          )}
          {canReopen && (
            <button type="button" onClick={() => setDialog('reopen')} className={BUTTON}>
              Reopen month
            </button>
          )}
        </div>
      </div>

      {fileError && <FormMessage tone="error">{fileError}</FormMessage>}
      {payslip.problem && <FormMessage tone="info">{payslip.problem}</FormMessage>}
      {payslip.warnings.map((warning) => (
        <FormMessage key={warning} tone="info">
          {warning}
        </FormMessage>
      ))}
      {!paid && (
        <p className="text-text-muted m-0 text-[0.76rem]">
          This month is not paid yet, so the PDF is a draft.
        </p>
      )}

      {pay ? (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <LinesTable
              title="Payments"
              lines={pay.payments}
              total={text(pay.gross_pay_text, pay.gross_pay)}
              totalLabel="Gross pay"
              currency={currency}
            />
            <LinesTable
              title="Deductions"
              lines={pay.deductions}
              total={text(pay.total_deductions_text, pay.total_deductions)}
              totalLabel="Total deductions"
              currency={currency}
            />
          </div>
          <div className="border-border bg-accent-tint flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3">
            <span className="text-[0.85rem] font-semibold">Net pay</span>
            <span className="text-accent text-[1.3rem] font-bold tabular-nums">
              {text(pay.net_pay_text, pay.net_pay)}
            </span>
          </div>
        </>
      ) : (
        <p className="text-text-muted m-0 text-[0.88rem]">
          {payslip.problem || 'This month has no pay worked out yet.'}
        </p>
      )}

      {payslip.amounts?.note && (
        <p className="border-border bg-surface m-0 border px-4 py-3 text-[0.84rem]">
          <strong>Note on the payslip: </strong>
          {payslip.amounts.note}
        </p>
      )}

      {(payslip.paid_on || payslip.paid_by || payslip.updated_by) && (
        <dl className="text-text-muted m-0 grid gap-x-6 gap-y-1 text-[0.78rem] sm:grid-cols-2">
          {payslip.paid_on && (
            <div>
              Paid on <strong>{formatDay(payslip.paid_on)}</strong>
              {payslip.payment_method &&
                ` by ${payslip.payment_method.replace(/_/g, ' ')}`}
              {payslip.payment_reference && ` · ${payslip.payment_reference}`}
            </div>
          )}
          {payslip.paid_by && <div>Paid by {payslip.paid_by}</div>}
          {payslip.updated_by && <div>Amounts last changed by {payslip.updated_by}</div>}
        </dl>
      )}

      {dialog === 'edit' && (
        <PayslipDialog
          row={row}
          month={month}
          monthLabel={label}
          currency={currency}
          onClose={() => setDialog(null)}
          onDone={(message) => {
            setDialog(null)
            onNotice(message)
          }}
        />
      )}
      {dialog === 'pay' && (
        <PayDialog
          month={month}
          monthLabel={label}
          employees={[ref]}
          who={who}
          onClose={() => setDialog(null)}
          onDone={(message) => {
            setDialog(null)
            onNotice(message)
          }}
        />
      )}
      {dialog === 'reopen' && (
        <ReopenDialog
          month={month}
          monthLabel={label}
          employee={ref}
          who={who}
          onClose={() => setDialog(null)}
          onDone={(message) => {
            setDialog(null)
            onNotice(message)
          }}
        />
      )}
    </div>
  )
}
