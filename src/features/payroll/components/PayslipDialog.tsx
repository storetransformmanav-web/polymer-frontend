import { useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { FileTextIcon, PlusIcon, TrashIcon } from '../../../components/ui/icons.tsx'
import { currencySymbol, formatCurrency } from '../../../lib/format.ts'
import type { PayrollRow } from '../../../lib/api/payroll.ts'
import type { Payslip } from '../../../lib/api/payslips.ts'
import { usePayslip, useSavePayslip } from '../hooks/usePayroll.ts'
import {
  PAYSLIP_AMOUNTS,
  PAYSLIP_LABEL_MAX,
  PAYSLIP_LINES_MAX,
  PAYSLIP_NOTE_MAX,
  buildPayslipBody,
  hasPayslipErrors,
  startPayslipDraft,
  validatePayslipDraft,
  type PayslipDraft,
  type PayslipLineDraft,
  type PayslipLineError,
} from '../utils/payslipDraft.ts'
import { detailText, fieldLabel } from '../utils/payslipDetails.ts'
import { isOtherMonth } from '../utils/payslipView.ts'

interface PayslipDialogProps {
  row: PayrollRow
  /** `YYYY-MM` — the payroll month the amounts belong to. */
  month: string
  monthLabel: string
  currency: string
  onClose: () => void
  onDone: (message: string) => void
}

const BUTTON =
  'cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const INPUT =
  'border-border bg-bg text-text focus:border-accent h-9 w-full rounded-lg border px-3 text-[0.85rem] outline-none'
const LABEL =
  'text-text-muted mb-1 block text-[0.72rem] font-bold tracking-wide uppercase'
const BAD = 'border-danger focus:border-danger'
const LINE_ERROR = 'text-danger m-0 text-[0.75rem]'

function LinesEditor({
  title,
  lines,
  symbol,
  errors,
  showErrors,
  onChange,
}: {
  title: string
  lines: PayslipLineDraft[]
  symbol: string
  /** Each line's own problems, by its place in the list. */
  errors: PayslipLineError[]
  showErrors: boolean
  onChange: (lines: PayslipLineDraft[]) => void
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-[0.9rem] font-bold">{title}</h3>
        <button
          type="button"
          disabled={lines.length >= PAYSLIP_LINES_MAX}
          onClick={() => onChange([...lines, { label: '', amount: '' }])}
          className="text-accent inline-flex cursor-pointer items-center gap-1 border-none bg-transparent p-0 text-[0.8rem] font-semibold disabled:opacity-50"
        >
          <PlusIcon width={14} height={14} />
          Add
        </button>
      </div>
      {lines.map((line, index) => {
        const error = showErrors ? errors[index] : undefined
        const labelId = `${title}-${index}-label-error`.replace(/\s+/g, '-')
        const amountId = `${title}-${index}-amount-error`.replace(/\s+/g, '-')
        return (
          <div key={index} className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <input
                aria-label={`${title}: name ${index + 1}`}
                placeholder="Name, e.g. Bonus"
                maxLength={PAYSLIP_LABEL_MAX}
                aria-invalid={!!error?.label}
                aria-describedby={error?.label ? labelId : undefined}
                value={line.label}
                onChange={(event) =>
                  onChange(
                    lines.map((entry, at) =>
                      at === index ? { ...entry, label: event.target.value } : entry,
                    ),
                  )
                }
                className={`${INPUT} ${error?.label ? BAD : ''}`}
              />
              <div className="relative w-36 shrink-0">
                <span className="text-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[0.85rem]">
                  {symbol}
                </span>
                <input
                  aria-label={`${title}: amount ${index + 1}`}
                  inputMode="decimal"
                  maxLength={15}
                  placeholder="0.00"
                  aria-invalid={!!error?.amount}
                  aria-describedby={error?.amount ? amountId : undefined}
                  value={line.amount}
                  onChange={(event) =>
                    onChange(
                      lines.map((entry, at) =>
                        at === index ? { ...entry, amount: event.target.value } : entry,
                      ),
                    )
                  }
                  className={`${INPUT} pl-7 ${error?.amount ? BAD : ''}`}
                />
              </div>
              <button
                type="button"
                aria-label={`Remove ${title.toLowerCase()} line ${index + 1}`}
                onClick={() => onChange(lines.filter((_, at) => at !== index))}
                className="text-text-muted hover:text-danger cursor-pointer border-none bg-transparent p-1"
              >
                <TrashIcon width={16} height={16} />
              </button>
            </div>
            {error?.label && (
              <p id={labelId} className={LINE_ERROR}>
                {error.label}
              </p>
            )}
            {error?.amount && (
              <p id={amountId} className={LINE_ERROR}>
                {error.amount}
              </p>
            )}
          </div>
        )
      })}
      {lines.length === 0 && (
        <p className="text-text-muted m-0 text-[0.78rem]">None added here.</p>
      )}
    </section>
  )
}

/**
 * Save Payslip: HR's amounts for one month. Save checks the numbers, then asks once; only
 * "Yes, update" sends `PUT /hr/payroll/payslips/{ref}?month=` with just what changed. A refusal
 * (a paid month has to be reopened first…) shows the backend's own message and the question
 * stays open. The new net pay is the backend's.
 */
export function PayslipDialog(props: PayslipDialogProps) {
  const { row, month, onClose } = props
  const ref = row.employee.employee_code || row.employee.user_id
  const loaded = usePayslip(ref, month)
  // The saved amounts come first, so the form opens with what HR already entered. When they
  // can't be read the form is not offered: a list saved over unread lines would replace them.
  // A copy kept from earlier is read again before the form opens, so it never starts from lines
  // someone has changed since; once open, the form keeps what is being typed.
  const [opened, setOpened] = useState(false)
  const problem = loaded.error ?? loaded.refreshError
  const fresh = !loaded.isPending && !loaded.isFetching && !problem
  if (fresh && !opened) setOpened(true)
  const otherMonth = loaded.payslip !== null && isOtherMonth(loaded.payslip, month)
  if (!opened || otherMonth) {
    return (
      <Dialog
        title={`Payslip for ${row.employee.full_name}`}
        role="dialog"
        wide
        onClose={onClose}
        footer={
          <>
            <button
              type="button"
              data-autofocus
              onClick={onClose}
              className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
            >
              Close
            </button>
            {problem && !otherMonth && (
              <button
                type="button"
                disabled={loaded.isFetching}
                onClick={loaded.retry}
                className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
              >
                {loaded.isFetching ? 'Trying again…' : 'Try again'}
              </button>
            )}
          </>
        }
      >
        {otherMonth ? (
          <FormMessage tone="error">
            {`The server sent the payslip for ${loaded.payslip?.month_label || loaded.payslip?.month}, not ${props.monthLabel || month}, so nothing can be changed here. Refresh the page and try again.`}
          </FormMessage>
        ) : problem ? (
          <FormMessage tone="error">
            {`The saved payslip could not be read, so it can't be changed yet. ${problem}`}
          </FormMessage>
        ) : (
          <div aria-busy="true" className="flex flex-col gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="bg-border h-8 animate-pulse rounded" />
            ))}
          </div>
        )}
      </Dialog>
    )
  }
  return <PayslipForm {...props} payslip={loaded.payslip} />
}

function PayslipForm({
  row,
  month,
  monthLabel,
  currency,
  payslip,
  onClose,
  onDone,
}: PayslipDialogProps & { payslip: Payslip | null }) {
  const { save, isSaving, error, reset } = useSavePayslip()
  const [start] = useState(() => startPayslipDraft(payslip))
  const [draft, setDraft] = useState<PayslipDraft>(start)
  const [asking, setAsking] = useState(false)
  const [showErrors, setShowErrors] = useState(false)

  const symbol = currencySymbol(currency || 'GBP')
  // Only what would be sent is checked, so a figure saved earlier never blocks another change.
  const errors = validatePayslipDraft(draft, start)
  const body = buildPayslipBody(start, draft)
  const changed = Object.keys(body).length > 0
  const ref = row.employee.employee_code || row.employee.user_id
  // Amounts are edited once the month is confirmed (`ready`) and before it is paid.
  const stage = payslip?.stage ?? ''
  const locked = payslip?.can_edit === false || (stage !== '' && stage !== 'ready')
  const automatic = {
    income_tax: payslip?.pay?.income_tax_automatic,
    national_insurance: payslip?.pay?.national_insurance_automatic,
    pension: payslip?.pay?.pension_automatic,
  }
  const hint = (value: unknown) => {
    const shown = detailText(value, currency || 'GBP')
    return shown ? `Automatic: ${shown}` : 'Automatic'
  }

  function check() {
    setShowErrors(true)
    if (hasPayslipErrors(errors) || !changed) return
    reset()
    setAsking(true)
  }

  async function confirm() {
    try {
      const answer = await save({ ref, month, body })
      const net = answer.payslip?.pay?.net_pay_text
      onDone(
        answer.message
          ? net
            ? `${answer.message} · Net pay ${net}`
            : answer.message
          : 'Payslip saved.',
      )
    } catch {
      // The backend's message shows below; the question stays open.
    }
  }

  const summary = (
    <ul className="border-border bg-surface m-0 flex list-none flex-col gap-1.5 border p-3 text-[0.85rem]">
      {PAYSLIP_AMOUNTS.filter(([key]) => key in body).map(([key, label]) => (
        <li key={key} className="flex justify-between gap-4">
          <span>{label}</span>
          <strong>
            {draft.amounts[key].trim() === ''
              ? 'Automatic'
              : formatCurrency(Number(draft.amounts[key]), currency || 'GBP')}
          </strong>
        </li>
      ))}
      {body.opening && (
        <li className="flex justify-between gap-4">
          <span>Totals since April</span>
          <strong>Changed</strong>
        </li>
      )}
      {'note' in body && (
        <li className="flex justify-between gap-4">
          <span>Note</span>
          <strong>{body.note ? 'Changed' : 'Removed'}</strong>
        </li>
      )}
      {body.other_payments && (
        <li className="flex justify-between gap-4">
          <span>Other payments</span>
          <strong>{body.other_payments.length} (replaces the saved list)</strong>
        </li>
      )}
      {body.other_deductions && (
        <li className="flex justify-between gap-4">
          <span>Other deductions</span>
          <strong>{body.other_deductions.length} (replaces the saved list)</strong>
        </li>
      )}
    </ul>
  )

  return (
    <Dialog
      title={`Payslip for ${row.employee.full_name}`}
      role="dialog"
      wide
      banded
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <FileTextIcon width={18} height={18} />
        </span>
      }
      subtitle={
        asking
          ? 'Are you sure you want to update this?'
          : `${row.employee.full_name} · ${monthLabel || month}`
      }
      onClose={onClose}
      closeDisabled={isSaving}
      footer={
        asking ? (
          <>
            <button
              type="button"
              data-autofocus
              disabled={isSaving}
              onClick={() => setAsking(false)}
              className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void confirm()}
              className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
            >
              {isSaving ? 'Updating…' : 'Yes, update'}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onClose}
              className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
            >
              Close
            </button>
            <button
              type="button"
              disabled={!changed || locked}
              onClick={check}
              className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
            >
              Save payslip
            </button>
          </>
        )
      }
    >
      {asking ? (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[0.85rem]">
            These changes are saved for {monthLabel || month}. The backend works out the
            new net pay.
          </p>
          {summary}
          {error && <FormMessage tone="error">{error}</FormMessage>}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {locked && (
            <FormMessage tone="info">
              {stage === 'salary_only' || stage === 'to_confirm'
                ? 'The amounts can be changed once this month is confirmed.'
                : `${payslip?.status_label || 'This month is paid'}. Reopen the month to change its amounts.`}
            </FormMessage>
          )}
          {payslip?.problem && <FormMessage tone="info">{payslip.problem}</FormMessage>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PAYSLIP_AMOUNTS.map(([key, label]) => (
              <div key={key}>
                <label className={LABEL} htmlFor={`payslip-${key}`}>
                  {label}
                </label>
                <div className="relative">
                  <span className="text-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[0.85rem]">
                    {symbol}
                  </span>
                  <input
                    id={`payslip-${key}`}
                    inputMode="decimal"
                    maxLength={15}
                    // An empty box is a saved null: the backend works the amount out.
                    placeholder={hint(automatic[key])}
                    value={draft.amounts[key]}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        amounts: { ...draft.amounts, [key]: event.target.value },
                      })
                    }
                    aria-invalid={showErrors && !!errors.amounts[key]}
                    className={`${INPUT} pl-7 ${showErrors && errors.amounts[key] ? BAD : ''}`}
                  />
                </div>
                {showErrors && errors.amounts[key] && (
                  <p className="text-danger m-0 mt-1 text-[0.75rem]">
                    {errors.amounts[key]}
                  </p>
                )}
              </div>
            ))}
          </div>
          <LinesEditor
            title="Other payments"
            lines={draft.otherPayments}
            symbol={symbol}
            errors={errors.payments}
            showErrors={showErrors}
            onChange={(lines) =>
              setDraft({ ...draft, otherPayments: lines, paymentsTouched: true })
            }
          />
          <LinesEditor
            title="Other deductions"
            lines={draft.otherDeductions}
            symbol={symbol}
            errors={errors.deductions}
            showErrors={showErrors}
            onChange={(lines) =>
              setDraft({ ...draft, otherDeductions: lines, deductionsTouched: true })
            }
          />
          <p className="text-text-muted m-0 text-[0.76rem]">
            An extra payment or deduction list replaces the one already saved for this
            month, so list every line you want to keep.
          </p>
          {Object.keys(draft.opening).length > 0 && (
            <section aria-label="Totals since April" className="flex flex-col gap-2">
              <h3 className="m-0 text-[0.9rem] font-bold">
                Totals since April{' '}
                <span className="text-text-muted text-[0.76rem] font-medium">
                  (optional)
                </span>
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {Object.entries(draft.opening).map(([key, value]) => (
                  <div key={key}>
                    <label className={LABEL} htmlFor={`payslip-opening-${key}`}>
                      {fieldLabel(key)}
                    </label>
                    <div className="relative">
                      <span className="text-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[0.85rem]">
                        {symbol}
                      </span>
                      <input
                        id={`payslip-opening-${key}`}
                        inputMode="decimal"
                        maxLength={15}
                        value={value}
                        onChange={(event) =>
                          setDraft({
                            ...draft,
                            opening: { ...draft.opening, [key]: event.target.value },
                          })
                        }
                        className={`${INPUT} pl-7`}
                      />
                    </div>
                  </div>
                ))}
              </div>
              {showErrors && errors.opening && (
                <p className="text-danger m-0 text-[0.75rem]">{errors.opening}</p>
              )}
            </section>
          )}
          <div>
            <label className={LABEL} htmlFor="payslip-note">
              Note on the payslip
            </label>
            <textarea
              id="payslip-note"
              rows={2}
              maxLength={PAYSLIP_NOTE_MAX}
              value={draft.note}
              onChange={(event) => setDraft({ ...draft, note: event.target.value })}
              className="border-border bg-bg text-text focus:border-accent w-full rounded-lg border px-3 py-2 text-[0.85rem] outline-none"
            />
            {showErrors && errors.note && (
              <p className="text-danger m-0 mt-1 text-[0.75rem]">{errors.note}</p>
            )}
          </div>
          {showErrors && hasPayslipErrors(errors) && (
            <FormMessage tone="error">
              {errors.lines ??
                'Fix the amounts marked above, then save the payslip again.'}
            </FormMessage>
          )}
          {/* The backend's refusal stays in view after Cancel, beside the boxes to fix. */}
          {error && <FormMessage tone="error">{error}</FormMessage>}
        </div>
      )}
    </Dialog>
  )
}
