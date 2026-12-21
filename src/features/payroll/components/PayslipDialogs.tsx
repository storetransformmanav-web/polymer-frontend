import { useState, type ReactNode } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import {
  CheckCircleIcon,
  CreditCardIcon,
  RefreshIcon,
} from '../../../components/ui/icons.tsx'
import { PAYROLL_SALARY_TYPES } from '../../../lib/api/payroll.ts'
import {
  UK_LIMITS,
  filterUkInput,
  normalizeUkField,
  validateUkField,
} from '../../../lib/ukValidation.ts'
import {
  PAYMENT_METHODS,
  type EmployeeSalaryBody,
  type PaymentMethod,
} from '../../../lib/api/payslips.ts'
import {
  paidMarkKey,
  usePaidMarks,
  usePayPayslips,
  useReopenPayslip,
  usePayslip,
  useSaveEmployeeSalary,
} from '../hooks/usePayroll.ts'
import { FIELD_BAD, FIELD_ERROR, FIELD_INPUT, FIELD_LABEL } from '../utils/formStyles.ts'
import { moneyError, parseMoney } from '../utils/money.ts'
import {
  SALARY_PER as PER,
  salaryMax,
  salaryMonths,
  salaryText,
} from '../utils/salary.ts'

const BUTTON =
  'cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const GHOST = `${BUTTON} border-border bg-bg text-text hover:border-accent`
const SOLID = `${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`
const INPUT =
  'border-border bg-bg text-text focus:border-accent h-9 w-full rounded-lg border px-3 text-[0.85rem] outline-none'
const LABEL =
  'text-text-muted mb-1 block text-[0.72rem] font-bold tracking-wide uppercase'

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)
const methodLabel = (method: string) => cap(method.replace(/_/g, ' '))

function Tile({ children }: { children: ReactNode }) {
  return (
    <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
      {children}
    </span>
  )
}

/** The shared frame: the form, then "Are you sure?", and only the second button sends. */
/** A form, then its "Are you sure?" step with the summary; the backend's refusal shows in both. */
export function AskFrame({
  title,
  subtitle,
  icon,
  asking,
  busy,
  confirmLabel,
  busyLabel,
  actionLabel,
  actionDisabled,
  onAction,
  onBack,
  onConfirm,
  onClose,
  error,
  children,
  summary,
  large = false,
}: {
  title: string
  subtitle: string
  icon: ReactNode
  asking: boolean
  busy: boolean
  confirmLabel: string
  busyLabel: string
  actionLabel: string
  actionDisabled?: boolean
  onAction: () => void
  onBack: () => void
  onConfirm: () => void
  onClose: () => void
  error: string | null
  children: ReactNode
  summary: ReactNode
  /** A wider window with more room between its fields (the salary windows). */
  large?: boolean
}) {
  return (
    <Dialog
      title={title}
      role="dialog"
      wide={!large}
      extraWide={large}
      banded
      icon={<Tile>{icon}</Tile>}
      subtitle={asking ? 'Are you sure you want to update this?' : subtitle}
      onClose={onClose}
      closeDisabled={busy}
      footer={
        asking ? (
          <>
            <button
              type="button"
              data-autofocus
              disabled={busy}
              onClick={onBack}
              className={GHOST}
            >
              Cancel
            </button>
            <button type="button" disabled={busy} onClick={onConfirm} className={SOLID}>
              {busy ? busyLabel : confirmLabel}
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onClose} className={GHOST}>
              Close
            </button>
            <button
              type="button"
              disabled={actionDisabled}
              onClick={onAction}
              className={SOLID}
            >
              {actionLabel}
            </button>
          </>
        )
      }
    >
      <div className={`flex flex-col ${large ? 'gap-5 py-1' : 'gap-4'}`}>
        {asking ? summary : children}
        {error && <FormMessage tone="error">{error}</FormMessage>}
      </div>
    </Dialog>
  )
}

interface PayDialogProps {
  month: string
  monthLabel: string
  /** Employee codes. */
  employees: string[]
  /** Who they are, for the question ("Alex Morgan", "3 employees"). */
  who: string
  onClose: () => void
  onDone: (message: string) => void
}

/** Mark a month as paid for one or many employees (`POST /hr/payroll/payslips/pay`). */
export function PayDialog({
  month,
  monthLabel,
  employees,
  who,
  onClose,
  onDone,
}: PayDialogProps) {
  const { save, isSaving, error, reset } = usePayPayslips()
  const paidMarks = usePaidMarks()
  const [paidOn, setPaidOn] = useState('')
  const [method, setMethod] = useState<'' | PaymentMethod>('')
  const [reference, setReference] = useState('')
  const [asking, setAsking] = useState(false)

  async function confirm() {
    try {
      const answer = await save({
        month,
        employees,
        ...(paidOn ? { paid_on: paidOn } : {}),
        ...(method ? { method } : {}),
        ...(reference.trim() ? { reference: reference.trim() } : {}),
      })
      // Not offered again for them, even while their rows don't say they are paid yet.
      paidMarks.remember(
        employees.map((code) => paidMarkKey(month, code)),
        true,
      )
      onDone(answer.message || 'Marked as paid.')
    } catch {
      // The backend's message shows in the question, which stays open.
    }
  }

  return (
    <AskFrame
      title="Mark as paid"
      subtitle={`${who} · ${monthLabel || month}`}
      icon={<CheckCircleIcon width={18} height={18} />}
      asking={asking}
      busy={isSaving}
      confirmLabel="Yes, mark as paid"
      busyLabel="Updating…"
      actionLabel="Mark as paid"
      onAction={() => {
        reset()
        setAsking(true)
      }}
      onBack={() => setAsking(false)}
      onConfirm={() => void confirm()}
      onClose={onClose}
      error={error}
      summary={
        <p className="m-0 text-[0.9rem]">
          Mark <strong>{who}</strong> as paid for <strong>{monthLabel || month}</strong>.
          A paid month can only be changed after it is reopened.
        </p>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor="pay-date">
            Paid on
          </label>
          <input
            id="pay-date"
            type="date"
            value={paidOn}
            onChange={(event) => setPaidOn(event.target.value)}
            className={INPUT}
          />
        </div>
        <SelectField
          compact
          id="pay-method"
          label="Payment method"
          value={method}
          options={[
            { value: '', label: 'Not stated' },
            ...PAYMENT_METHODS.map((value) => ({ value, label: methodLabel(value) })),
          ]}
          onChange={(value) => setMethod(value as '' | PaymentMethod)}
        />
        <div className="sm:col-span-2">
          <label className={LABEL} htmlFor="pay-reference">
            Reference (optional)
          </label>
          <input
            id="pay-reference"
            maxLength={100}
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            className={INPUT}
          />
        </div>
      </div>
    </AskFrame>
  )
}

/** Reopen a paid month (`POST /hr/payroll/payslips/reopen`); a reason is required. */
export function ReopenDialog({
  month,
  monthLabel,
  employee,
  who,
  onClose,
  onDone,
}: {
  month: string
  monthLabel: string
  employee: string
  who: string
  onClose: () => void
  onDone: (message: string) => void
}) {
  const { save, isSaving, error, reset } = useReopenPayslip()
  const paidMarks = usePaidMarks()
  const [reason, setReason] = useState('')
  const [asking, setAsking] = useState(false)

  async function confirm() {
    try {
      const answer = await save({ month, employee, reason: reason.trim() })
      // Open again: Mark as paid may be offered once more.
      paidMarks.remember([paidMarkKey(month, employee)], false)
      onDone(answer.message || 'Month reopened.')
    } catch {
      // The backend's message shows in the question, which stays open.
    }
  }

  return (
    <AskFrame
      title="Reopen month"
      subtitle={`${who} · ${monthLabel || month}`}
      icon={<RefreshIcon width={18} height={18} />}
      asking={asking}
      busy={isSaving}
      confirmLabel="Yes, reopen"
      busyLabel="Reopening…"
      actionLabel="Reopen month"
      actionDisabled={reason.trim() === ''}
      onAction={() => {
        reset()
        setAsking(true)
      }}
      onBack={() => setAsking(false)}
      onConfirm={() => void confirm()}
      onClose={onClose}
      error={error}
      summary={
        <p className="m-0 text-[0.9rem]">
          Reopen <strong>{monthLabel || month}</strong> for <strong>{who}</strong>. Its
          amounts can then be changed and the month paid again. Reason:{' '}
          <em>{reason.trim()}</em>
        </p>
      }
    >
      <div>
        <label className={LABEL} htmlFor="reopen-reason">
          Reason (required)
        </label>
        <textarea
          id="reopen-reason"
          rows={3}
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="border-border bg-bg text-text focus:border-accent w-full rounded-lg border px-3 py-2 text-[0.85rem] outline-none"
        />
      </div>
    </AskFrame>
  )
}

/**
 * Change the salary and pay type (`PUT /hr/employees/{ref}`); only what is typed is sent. A new
 * pay type needs its own amount: the old figure means something else under it (a year's salary
 * is not an hourly rate), so it is never carried over.
 */
export function SalaryDialog({
  title = 'Change salary',
  employeeRef,
  who,
  currentType,
  currentSalary,
  month,
  currency = 'GBP',
  onClose,
  onDone,
}: {
  /** The window's heading: "Set salary" for someone with none saved yet. */
  title?: string
  employeeRef: string
  who: string
  currentType: string
  /** The saved salary or hourly rate, when the page has it as a number. */
  currentSalary: number | null
  /** `YYYY-MM`, to read the saved tax code and NI category from that month's payslip. */
  month: string
  currency?: string
  onClose: () => void
  onDone: (message: string) => void
}) {
  const { save, isSaving, error, reset } = useSaveEmployeeSalary()
  const { payslip } = usePayslip(employeeRef, month)
  const startType =
    (PAYROLL_SALARY_TYPES as readonly string[]).includes(currentType) &&
    currentType !== 'none'
      ? currentType
      : ''
  const startSalary = currentSalary === null ? '' : String(currentSalary)
  const startTax = payslip?.pay?.tax_code ?? ''
  const startNi = payslip?.pay?.ni_category ?? ''
  // A box shows what the backend has until the person types in it.
  const [typed, setTyped] = useState<{
    type?: string
    salary?: string
    taxCode?: string
    niCategory?: string
  }>({})
  const type = typed.type ?? startType
  const typeChanged = type !== '' && type !== startType
  // Under a new pay type the box starts empty, so the old figure can't slip through.
  const salary = typed.salary ?? (typeChanged ? '' : startSalary)
  const taxCode = typed.taxCode ?? startTax
  const niCategory = typed.niCategory ?? startNi
  // A new pay type drops what was typed for the old one: an amount meant "a year" is not "an hour".
  const setType = (value: string) =>
    setTyped((old) => ({ ...old, type: value, salary: undefined }))
  const setSalary = (value: string) => setTyped((old) => ({ ...old, salary: value }))
  const setTaxCode = (value: string) =>
    setTyped((old) => ({ ...old, taxCode: filterUkInput('tax_code', value) }))
  const setNiCategory = (value: string) =>
    setTyped((old) => ({ ...old, niCategory: filterUkInput('ni_category', value) }))
  const [asking, setAsking] = useState(false)
  const [showError, setShowError] = useState(false)

  // Only an amount that was typed, or one a new pay type needs, is checked: a saved figure the
  // backend holds never blocks a change to the tax code.
  const amountTouched = typed.salary !== undefined || typeChanged
  const amountError = amountTouched
    ? moneyError(salary, {
        required: typeChanged ? 'Enter the new amount for this pay type.' : undefined,
        min: 'positive',
        max: salaryMax(type),
        currency,
      })
    : null
  const amount = amountError === null ? parseMoney(salary) : null
  // An amount needs a pay type to mean anything: "2500" a year, a month or an hour?
  const typeMissing = type === '' && amount !== null
  const amountChanged =
    amount !== null &&
    !Number.isNaN(amount) &&
    (typeChanged || currentSalary === null || amount !== currentSalary)
  const taxTyped = taxCode.trim() !== '' && taxCode.trim() !== startTax
  const niTyped = niCategory.trim() !== '' && niCategory.trim() !== startNi
  const taxError = taxTyped ? validateUkField('tax_code', taxCode) : null
  const niError = niTyped ? validateUkField('ni_category', niCategory) : null
  const body: EmployeeSalaryBody = {
    ...(typeChanged ? { salary_type: type } : {}),
    ...(amountChanged && amount !== null ? { salary: amount } : {}),
    ...(taxTyped ? { tax_code: normalizeUkField('tax_code', taxCode) } : {}),
    ...(niTyped ? { ni_category: normalizeUkField('ni_category', niCategory) } : {}),
  }
  // A change of pay also says when it starts and, if typed, why.
  const payChanged = typeChanged || amountChanged
  const [startsOn, setStartsOn] = useState('')
  const [reason, setReason] = useState('')
  const [months] = useState(salaryMonths)
  if (payChanged) {
    if (type) body.salary_type = type
    if (startsOn) body.salary_from = startsOn
    if (reason.trim()) body.salary_reason = reason.trim()
  }
  const startsLabel = months.find((month) => month.value === startsOn)?.label
  const changed = Object.keys(body).length > 0
  const invalid =
    amountError !== null ||
    typeMissing ||
    taxError !== null ||
    niError !== null ||
    (payChanged && !startsOn)
  /** "£2,500.00 a month"; £0.00 when there is no figure. */
  const payText = (value: number | null, payType: string) =>
    salaryText(value, payType, currency)

  async function confirm() {
    try {
      const answer = await save({ ref: employeeRef, body })
      onDone(answer.message || 'Salary updated.')
    } catch {
      // The backend's message shows in the question, which stays open.
    }
  }

  return (
    <AskFrame
      large
      title={title}
      subtitle={who}
      icon={<CreditCardIcon width={18} height={18} />}
      asking={asking}
      busy={isSaving}
      confirmLabel="Yes, update"
      busyLabel="Updating…"
      actionLabel="Save salary"
      // On while there is something to save, or a problem to explain.
      actionDisabled={!changed && !invalid}
      onAction={() => {
        setShowError(true)
        if (invalid || !changed) return
        reset()
        setAsking(true)
      }}
      onBack={() => setAsking(false)}
      onConfirm={() => void confirm()}
      onClose={onClose}
      error={error}
      summary={
        <ul className="border-border bg-surface m-0 flex list-none flex-col gap-2 border p-4 text-[0.9rem]">
          {body.salary_type && (
            <li>
              Pay type: {typeChanged && startType && <>{cap(startType)} → </>}
              <strong>{cap(body.salary_type)}</strong>
            </li>
          )}
          {body.salary !== undefined && (
            <li>
              Salary:{' '}
              {currentSalary !== null && <>{payText(currentSalary, startType)} → </>}
              <strong>{payText(body.salary, type || startType)}</strong>
            </li>
          )}
          {body.salary_from && (
            <li>
              Starts from: <strong>{startsLabel}</strong>
            </li>
          )}
          {body.salary_reason && (
            <li>
              Reason: <strong>{body.salary_reason}</strong>
            </li>
          )}
          {body.tax_code && (
            <li>
              Tax code: <strong>{body.tax_code}</strong>
            </li>
          )}
          {body.ni_category && (
            <li>
              NI category: <strong>{body.ni_category}</strong>
            </li>
          )}
        </ul>
      }
    >
      <div className="grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2">
        <div>
          <SelectField
            id="salary-type"
            label="Pay type"
            value={type}
            options={[
              // "Choose" only while no pay type is saved: one that is can be changed, not removed.
              ...(startType === '' ? [{ value: '', label: 'Choose a pay type' }] : []),
              ...PAYROLL_SALARY_TYPES.filter((value) => value !== 'none').map(
                (value) => ({
                  value,
                  label: cap(value),
                }),
              ),
            ]}
            onChange={setType}
          />
          {showError && typeMissing && (
            <p id="salary-type-error" className={FIELD_ERROR}>
              Choose the pay type for this amount.
            </p>
          )}
        </div>
        <div>
          <label className={FIELD_LABEL} htmlFor="salary-amount">
            Salary or rate
          </label>
          <input
            id="salary-amount"
            autoComplete="off"
            inputMode="decimal"
            maxLength={15}
            value={salary}
            placeholder={
              typeChanged || startType === ''
                ? `The amount ${PER[type] ?? ''}`.trim()
                : 'Leave empty to keep it'
            }
            onChange={(event) => setSalary(event.target.value)}
            aria-invalid={showError && amountError !== null}
            aria-describedby={
              showError && amountError ? 'salary-amount-error' : undefined
            }
            className={`${FIELD_INPUT} ${showError && amountError ? FIELD_BAD : ''}`}
          />
          {showError && amountError && (
            <p id="salary-amount-error" className={FIELD_ERROR}>
              {amountError}
            </p>
          )}
        </div>
        <div>
          <SelectField
            shortList
            id="salary-from"
            label="Starts from"
            value={startsOn}
            options={[{ value: '', label: 'Choose a month' }, ...months]}
            onChange={setStartsOn}
          />
          {showError && payChanged && !startsOn && (
            <p className={FIELD_ERROR}>Choose the month it starts.</p>
          )}
        </div>
        <div>
          <label className={FIELD_LABEL} htmlFor="salary-reason">
            Reason
          </label>
          <input
            id="salary-reason"
            autoComplete="off"
            maxLength={300}
            value={reason}
            placeholder="For example: Yearly raise"
            onChange={(event) => setReason(event.target.value)}
            className={FIELD_INPUT}
          />
        </div>
        <div>
          <label className={FIELD_LABEL} htmlFor="salary-tax">
            Tax code
          </label>
          <input
            id="salary-tax"
            autoComplete="off"
            maxLength={UK_LIMITS.tax_code}
            value={taxCode}
            placeholder="Leave empty to keep it"
            onChange={(event) => setTaxCode(event.target.value)}
            aria-invalid={showError && taxError !== null}
            aria-describedby={showError && taxError ? 'salary-tax-error' : undefined}
            className={`${FIELD_INPUT} ${showError && taxError ? FIELD_BAD : ''}`}
          />
          {showError && taxError && (
            <p id="salary-tax-error" className={FIELD_ERROR}>
              {taxError}.
            </p>
          )}
        </div>
        <div>
          <label className={FIELD_LABEL} htmlFor="salary-ni">
            NI category
          </label>
          <input
            id="salary-ni"
            autoComplete="off"
            maxLength={UK_LIMITS.ni_category}
            value={niCategory}
            placeholder="Leave empty to keep it"
            onChange={(event) => setNiCategory(event.target.value)}
            aria-invalid={showError && niError !== null}
            aria-describedby={showError && niError ? 'salary-ni-error' : undefined}
            className={`${FIELD_INPUT} ${showError && niError ? FIELD_BAD : ''}`}
          />
          {showError && niError && (
            <p id="salary-ni-error" className={FIELD_ERROR}>
              {niError}.
            </p>
          )}
        </div>
      </div>
    </AskFrame>
  )
}
