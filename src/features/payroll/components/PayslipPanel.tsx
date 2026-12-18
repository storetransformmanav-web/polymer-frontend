import { useEffect, useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { CheckCircleIcon, DownloadIcon, EyeIcon } from '../../../components/ui/icons.tsx'
import { downloadBlob } from '../../../lib/download.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { PayrollRow } from '../../../lib/api/payroll.ts'
import type { Payslip, PayslipLine } from '../../../lib/api/payslips.ts'
import { formatCurrency } from '../../../lib/format.ts'
import { usePayslip } from '../hooks/usePayroll.ts'
import { PayDialog, ReopenDialog } from './PayslipDialogs.tsx'
import { PayslipDialog } from './PayslipDialog.tsx'
import { ConfirmPayDialog } from './ConfirmPayDialog.tsx'
import { detailRows, detailText, record } from '../utils/payslipDetails.ts'
import { formatDay, paymentTone } from '../utils/payslipView.ts'
import { Sensitive } from '../../../components/ui/Sensitive.tsx'

/**
 * How the browser's PDF viewer opens the preview: fitted to the width, with no page thumbnails
 * beside it (`navpanes` for Chrome and Edge, `pagemode` for Firefox; a viewer ignores what it
 * doesn't know).
 */
const PDF_VIEW = '#view=FitH&navpanes=0&pagemode=none'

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
            <span className="tabular-nums">
              <Sensitive label={line.label}>
                {formatCurrency(line.amount, currency)}
              </Sensitive>
            </span>
          </li>
        ))}
      </ul>
      <div className="bg-accent-tint mt-auto flex justify-between px-4 py-2.5 text-[0.86rem] font-bold">
        <span>{totalLabel}</span>
        <span className="tabular-nums">
          <Sensitive label={totalLabel}>{total}</Sensitive>
        </span>
      </div>
    </section>
  )
}

function DetailsCard({ title, rows }: { title: string; rows: [string, string][] }) {
  if (rows.length === 0) return null
  return (
    <section
      aria-label={title}
      className="border-border bg-bg min-w-0 overflow-hidden rounded-2xl border"
    >
      <h3 className="bg-table-head border-border-strong m-0 border-b px-4 py-2.5 text-[0.78rem] font-bold tracking-wide uppercase">
        {title}
      </h3>
      <dl className="m-0 px-4 py-1">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="border-border flex justify-between gap-4 border-b py-1.5 text-[0.84rem] last:border-b-0"
          >
            <dt className="text-text-muted">{label}</dt>
            <dd className="m-0 min-w-0 text-right font-semibold break-words whitespace-pre-line">
              <Sensitive label={label}>{value}</Sensitive>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** The company, the period, the employee's address, the employer's costs and the year so far. */
function PayDetails({
  pay,
  currency,
}: {
  pay: NonNullable<Payslip['pay']>
  currency: string
}) {
  const one = (label: string, value: unknown): [string, string][] => {
    const shown = detailText(value, currency)
    return shown ? [[label, shown]] : []
  }
  const period = record(pay.period)
  const employee: [string, string][] = [
    ...(detailText(pay.address)
      ? ([['Address', detailText(pay.address, '', '\n')]] as [string, string][])
      : []),
    ...one('Tax code', pay.tax_code),
    ...one('NI number', pay.ni_number),
    ...one('NI category', pay.ni_category),
    ...one('Pay period', period.label ?? detailText(pay.period, '', ' – ')),
  ]
  // Always shown: an amount the backend left out is £0.00.
  const amount = (label: string, value: unknown): [string, string] => [
    label,
    detailText(value, currency) || formatCurrency(0, currency),
  ]
  const costs: [string, string][] = [
    amount('Taxable gross pay', pay.taxable_gross_pay_text || pay.taxable_gross_pay),
    amount('Employer NI', pay.employer_ni_text || pay.employer_ni),
    amount('Employer pension', pay.employer_pension_text || pay.employer_pension),
  ]
  const company =
    typeof pay.company === 'string' ? one('Name', pay.company) : detailRows(pay.company)
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <DetailsCard title="Company" rows={company} />
      <DetailsCard title="Employee" rows={employee} />
      <DetailsCard title="Taxable pay and employer costs" rows={costs} />
      <DetailsCard title="Year to date" rows={detailRows(pay.year_to_date, currency)} />
    </div>
  )
}

/**
 * One employee's payslip for one month: the payments and deductions, the net pay and who paid
 * it. Every figure, status and button comes from `GET /hr/payroll/payslips/{ref}`, whose `stage`
 * says what to show: `salary_only` (salary and why), `to_confirm` (why, and Confirm), `ready`
 * (Edit, PDF, Mark as paid) or `paid` (PDF, Reopen). A button is also hidden when the backend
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
  const [dialog, setDialog] = useState<'edit' | 'pay' | 'reopen' | 'confirm' | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  // The preview's address is freed when it closes, and when the page goes.
  useEffect(() => {
    if (!preview) return undefined
    return () => URL.revokeObjectURL(preview)
  }, [preview])
  const [downloading, setDownloading] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

  const payslip = slip.payslip
  const pay = payslip?.pay ?? null
  const stage = payslip?.stage ?? ''
  const paid = stage === 'paid' || payslip?.status === 'paid'
  const open = stage === 'ready' || (stage === '' && !paid)
  const canEdit = open && payslip?.can_edit !== false
  const canPay = open && payslip?.can_pay !== false
  const canPdf = paid || open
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

  /** The API can't be put in a frame, so the PDF is fetched with the login and shown as a blob. */
  async function showPreview() {
    setFileError(null)
    setDownloading(true)
    try {
      const file = await api.hr.payslipPdf(ref, month, true)
      setPreview(URL.createObjectURL(new Blob([file.blob], { type: 'application/pdf' })))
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
          {canPdf && (
            <>
              <button
                type="button"
                aria-haspopup="dialog"
                disabled={downloading}
                onClick={() => void showPreview()}
                className={BUTTON}
              >
                <EyeIcon width={15} height={15} />
                Preview PDF
              </button>
              <button
                type="button"
                disabled={downloading}
                onClick={() => void download()}
                className={BUTTON}
              >
                <DownloadIcon width={15} height={15} />
                {downloading ? 'Preparing…' : 'Download PDF'}
              </button>
            </>
          )}
          {stage === 'to_confirm' && row.can_confirm !== false && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setDialog('confirm')}
              className={SOLID}
            >
              <CheckCircleIcon width={15} height={15} />
              Confirm
            </button>
          )}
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
      {!paid && canPdf && (
        <p className="text-text-muted m-0 text-[0.76rem]">
          This month is not paid yet, so the PDF is a draft.
        </p>
      )}

      {stage === 'salary_only' || stage === 'to_confirm' ? (
        <dl className="border-border bg-surface m-0 flex justify-between gap-4 border px-4 py-3 text-[0.9rem]">
          <dt className="text-text-muted">Salary</dt>
          <dd className="m-0 font-bold">
            <Sensitive label="salary">
              {payslip.salary_text ||
                pay?.salary_text ||
                row.salary_text ||
                formatCurrency(0, currency)}
            </Sensitive>
          </dd>
        </dl>
      ) : pay ? (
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
              <Sensitive label="net pay">{text(pay.net_pay_text, pay.net_pay)}</Sensitive>
            </span>
          </div>
          <PayDetails pay={pay} currency={currency} />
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
      {dialog === 'confirm' && (
        <ConfirmPayDialog
          request={{ status: 'confirmed', employees: [{ code: ref, name: who }] }}
          dateFrom={`${month}-01`}
          periodLabel={label}
          onClose={() => setDialog(null)}
          onDone={(message) => {
            setDialog(null)
            onNotice(message || 'Saved.')
          }}
        />
      )}
      {preview && (
        <Dialog
          title={`Payslip preview · ${label}`}
          role="dialog"
          fill
          closeButton
          onClose={() => setPreview(null)}
          footer={
            <button
              type="button"
              data-autofocus
              onClick={() => setPreview(null)}
              className={BUTTON}
            >
              Close
            </button>
          }
        >
          <iframe
            src={`${preview}${PDF_VIEW}`}
            title={`Payslip PDF for ${who}, ${label}`}
            className="border-border min-h-0 w-full flex-1 border"
          />
        </Dialog>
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
