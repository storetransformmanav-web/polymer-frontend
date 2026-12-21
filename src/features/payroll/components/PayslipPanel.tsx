import { useEffect, useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  DownloadIcon,
  EyeIcon,
} from '../../../components/ui/icons.tsx'
import { downloadBlob } from '../../../lib/download.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { PayrollRow } from '../../../lib/api/payroll.ts'
import { formatCurrency } from '../../../lib/format.ts'
import { usePayslip } from '../hooks/usePayroll.ts'
import { PayDialog, ReopenDialog } from './PayslipDialogs.tsx'
import { ReasonButton } from './ReasonButton.tsx'
import { PayslipDialog } from './PayslipDialog.tsx'
import { ConfirmPayDialog } from './ConfirmPayDialog.tsx'
import { PayslipBreakdown } from './PayslipBreakdown.tsx'
import { formatDay, isOtherMonth, paymentTone } from '../utils/payslipView.ts'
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

/**
 * The backend's notes on the payslip (what is missing, what to check), two to a row from `md`;
 * an odd last one takes the whole row.
 */
function PayslipNotes({ notes }: { notes: string[] }) {
  const shown = [...new Set(notes.filter(Boolean))]
  if (shown.length === 0) return null
  return (
    <ul
      aria-label="Notes on this payslip"
      className="m-0 grid list-none gap-2 p-0 md:grid-cols-2"
    >
      {shown.map((note) => (
        <li
          key={note}
          className="border-border bg-surface text-text-muted flex items-start gap-2 rounded-lg border px-3 py-2 text-[0.82rem] leading-snug md:last:odd:col-span-2"
        >
          <AlertTriangleIcon
            width={15}
            height={15}
            className="text-warning mt-px shrink-0"
          />
          <span>{note}</span>
        </li>
      ))}
    </ul>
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
  monthRunning = false,
  onNotice,
  readOnly = false,
}: {
  row: PayrollRow
  month: string
  monthLabel: string
  currency: string
  /** The month is still running (the backend's `is_current`): its pay can't be confirmed or paid yet. */
  monthRunning?: boolean
  onNotice: (message: string) => void
  /** An employee's own payslip: preview and download only, whatever the answer allows. */
  readOnly?: boolean
}) {
  const code = row.employee.employee_code || row.employee.user_id
  const ref = readOnly ? 'me' : code
  const slip = usePayslip(ref, month)
  const [dialog, setDialog] = useState<
    'edit' | 'pay' | 'reopen' | 'confirm' | 'unconfirm' | null
  >(null)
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
  const canEdit = !readOnly && open && payslip?.can_edit !== false
  const canPay = !readOnly && open && payslip?.can_pay !== false && !monthRunning
  // Your own payslip is a PDF only once it is paid.
  const canPdf = paid || (open && !readOnly)
  const canReopen = !readOnly && paid && payslip?.can_reopen !== false
  const paidReason = [
    `Already marked as paid for ${monthLabel || month}`,
    payslip?.paid_on ? ` on ${formatDay(payslip.paid_on)}` : '',
    payslip?.paid_by ? ` by ${payslip.paid_by}` : '',
    canReopen ? '. To change it, reopen the month first.' : '.',
  ].join('')

  async function download() {
    setFileError(null)
    setDownloading(true)
    try {
      const file = await api.hr.payslipPdf(ref, month)
      downloadBlob(file.filename || `payslip_${code}_${month}.pdf`, file.blob)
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
  // The backend answered for another month: nothing of it may be paid, changed or downloaded
  // as if it were the month on screen.
  if (isOtherMonth(payslip, month)) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-10 text-center text-[0.9rem]">
        <FormMessage tone="error">
          {`The server sent the payslip for ${payslip.month_label || payslip.month}, not ${monthLabel || month}, so it is not shown here. Try again, and if it happens again, tell the payroll administrator.`}
        </FormMessage>
        <button type="button" onClick={slip.retry} className={BUTTON}>
          Try again
        </button>
      </div>
    )
  }

  const who = row.employee.full_name
  const label = payslip.month_label || monthLabel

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
          {!readOnly &&
            (row.can_confirm === true ||
              (stage === 'to_confirm' && row.can_confirm !== false)) &&
            !monthRunning && (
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
          {!readOnly && row.can_undo === true && !monthRunning && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setDialog('unconfirm')}
              className={BUTTON}
            >
              Set to Not confirmed
            </button>
          )}
          {canEdit && (
            <button type="button" onClick={() => setDialog('edit')} className={BUTTON}>
              Edit amounts
            </button>
          )}
          {!readOnly && (canPay || paid) && (
            // Once paid the button stays, switched off, and says why on hover.
            <ReasonButton
              reason={paid ? paidReason : null}
              opensDialog
              onClick={() => setDialog('pay')}
              className={SOLID}
            >
              Mark as paid
            </ReasonButton>
          )}
          {canReopen && (
            <button type="button" onClick={() => setDialog('reopen')} className={BUTTON}>
              Reopen month
            </button>
          )}
        </div>
      </div>

      {!readOnly && monthRunning && (
        <p className="text-text-muted m-0 text-[0.78rem]">
          Pay can be confirmed once {label} is over.
        </p>
      )}
      {fileError && <FormMessage tone="error">{fileError}</FormMessage>}
      <PayslipNotes notes={[payslip.problem, ...payslip.warnings]} />
      {!paid && canPdf && (
        <p className="text-text-muted m-0 text-[0.76rem]">
          This month is not paid yet, so the PDF is a draft.
        </p>
      )}

      {stage === 'salary_only' || stage === 'to_confirm' || (readOnly && !paid) ? (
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
        <PayslipBreakdown pay={pay} currency={currency} who={who} />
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
      {(dialog === 'confirm' || dialog === 'unconfirm') && (
        <ConfirmPayDialog
          request={{
            status: dialog === 'confirm' ? 'confirmed' : 'not_confirmed',
            employees: [{ code: ref, name: who }],
          }}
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
