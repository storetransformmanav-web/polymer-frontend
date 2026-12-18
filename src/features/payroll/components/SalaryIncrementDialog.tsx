import { useState } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { TrendingUpIcon } from '../../../components/ui/icons.tsx'
import type { EmployeeSalaryBody } from '../../../lib/api/payslips.ts'
import type { SalaryChange } from '../../../lib/api/salary.ts'
import { currencySymbol, formatCurrency } from '../../../lib/format.ts'
import { useSaveEmployeeSalary } from '../hooks/usePayroll.ts'
import {
  INCREMENT_PERCENTS,
  INCREMENT_REASONS,
  applyIncrement,
  incrementError,
  monthLabel,
  salaryMonths,
  salaryText,
  type IncrementMode,
} from '../utils/salary.ts'
import { FIELD_ERROR, FIELD_INPUT, FIELD_LABEL } from '../utils/formStyles.ts'
import { AskFrame } from './PayslipDialogs.tsx'

const LABEL =
  'text-text-muted mb-1 block text-[0.72rem] font-bold tracking-wide uppercase'
const CHIP =
  'border-border bg-bg text-text hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent-tint aria-pressed:text-accent cursor-pointer rounded-full border px-3 py-1 text-[0.8rem] font-semibold transition-colors'

/** Digits and one decimal point only. */
const cleanNumber = (text: string) =>
  text.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')

const percentText = (value: number) =>
  `${value.toLocaleString('en-GB', { maximumFractionDigits: 2 })}%`

/**
 * Give an employee a salary increment: by a percentage or an amount, from a chosen month, with an
 * optional reason. Only raises the salary — the pay type, tax code and NI category stay as they are
 * (Set salary sets the first salary and its pay type). The new figure is worked out here from what is typed and
 * shown before anything is sent; then one `PUT /hr/employees/{ref}` with the new salary, never
 * retried. The backend's refusal shows in the question, which stays open.
 */
export function SalaryIncrementDialog({
  employeeRef,
  who,
  payType,
  currentSalary,
  currency = 'GBP',
  planned = null,
  onClose,
  onDone,
}: {
  employeeRef: string
  who: string
  /** `annual`, `monthly` or `hourly`: stays as it is. */
  payType: string
  /** The salary in effect now (a year's salary, a month's or an hourly rate). */
  currentSalary: number
  currency?: string
  /** A salary change already planned, to say so before another is added. */
  planned?: SalaryChange | null
  onClose: () => void
  onDone: (message: string) => void
}) {
  const { save, isSaving, error, reset } = useSaveEmployeeSalary()
  const [mode, setMode] = useState<IncrementMode>('percent')
  const [typed, setTyped] = useState('')
  const [startsOn, setStartsOn] = useState('')
  const [reason, setReason] = useState('')
  const [months] = useState(() => salaryMonths())
  const [asking, setAsking] = useState(false)
  const [showErrors, setShowErrors] = useState(false)

  const symbol = currencySymbol(currency) || currency
  const result = applyIncrement(currentSalary, mode, typed)
  const problem = incrementError(currentSalary, mode, typed)
  const startsLabel = monthLabel(startsOn)
  const plannedLabel = planned?.starts_on ? monthLabel(planned.starts_on) : ''
  const now = salaryText(currentSalary, payType, currency)
  const after = result ? salaryText(result.newSalary, payType, currency) : ''
  const increase = result
    ? `+${formatCurrency(result.difference, currency)} (+${percentText(result.percent)})`
    : ''

  function switchMode(next: IncrementMode) {
    if (next === mode) return
    // 5 means 5% in one mode and £5 in the other, so the box starts again.
    setMode(next)
    setTyped('')
  }

  async function confirm() {
    if (!result) return
    const body: EmployeeSalaryBody = {
      salary_type: payType,
      salary: result.newSalary,
      salary_from: startsOn,
      ...(reason.trim() ? { salary_reason: reason.trim() } : {}),
    }
    try {
      const answer = await save({ ref: employeeRef, body })
      onDone(answer.message || 'Salary increment saved.')
    } catch {
      // The backend's message shows in the question, which stays open.
    }
  }

  return (
    <AskFrame
      large
      title="Salary increment"
      subtitle={who}
      icon={<TrendingUpIcon width={18} height={18} />}
      asking={asking}
      busy={isSaving}
      confirmLabel="Yes, give increment"
      busyLabel="Saving…"
      actionLabel="Review increment"
      actionDisabled={typed.trim() === ''}
      onAction={() => {
        setShowErrors(true)
        if (problem || !startsOn) return
        reset()
        setAsking(true)
      }}
      onBack={() => setAsking(false)}
      onConfirm={() => void confirm()}
      onClose={onClose}
      error={error}
      summary={
        <dl className="border-border bg-surface m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 border p-4 text-[0.9rem]">
          <dt className="text-text-muted">Employee</dt>
          <dd className="m-0 font-semibold">{who}</dd>
          <dt className="text-text-muted">Salary</dt>
          <dd className="m-0 tabular-nums">
            {now} → <strong>{after}</strong>
          </dd>
          <dt className="text-text-muted">Increase</dt>
          <dd className="text-success m-0 font-semibold tabular-nums">{increase}</dd>
          <dt className="text-text-muted">Starts from</dt>
          <dd className="m-0 font-semibold">{startsLabel}</dd>
          {reason.trim() && (
            <>
              <dt className="text-text-muted">Reason</dt>
              <dd className="m-0 break-words">{reason.trim()}</dd>
            </>
          )}
        </dl>
      }
    >
      {/* 1. Where it starts from */}
      <section
        aria-label="Current salary"
        className="border-border bg-surface flex items-center justify-between gap-3 border px-4 py-3"
      >
        <div className="min-w-0">
          <div className={LABEL}>Current salary</div>
          <div className="text-[1.15rem] font-bold tabular-nums">{now}</div>
        </div>
        <span className="bg-accent-tint text-accent shrink-0 rounded-full px-2.5 py-0.5 text-[0.72rem] font-bold capitalize">
          {payType}
        </span>
      </section>

      {planned && (
        <FormMessage tone="info">
          {`A salary change is already planned from ${plannedLabel} (${
            planned.salary_text ||
            salaryText(planned.salary, planned.salary_type ?? payType, currency)
          }). This increment is worked out from the current salary.`}
        </FormMessage>
      )}

      {/* 2. How much */}
      <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
        <legend className={LABEL}>Increase by</legend>
        <div className="border-border bg-surface flex w-full gap-1 rounded-lg border p-1 sm:w-80">
          {(
            [
              ['percent', 'Percentage (%)'],
              ['amount', `Amount (${symbol})`],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className="has-checked:bg-accent has-checked:text-accent-contrast text-text-muted has-focus-visible:ring-accent relative flex-1 cursor-pointer rounded-md px-3 py-1.5 text-center text-[0.82rem] font-semibold transition-colors has-focus-visible:ring-2"
            >
              <input
                type="radio"
                name="increment-mode"
                value={value}
                checked={mode === value}
                onChange={() => switchMode(value)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="border-border bg-bg focus-within:border-accent flex h-10 w-40 items-center rounded-lg border">
            {mode === 'amount' && (
              <span className="text-text-muted pl-3 text-[0.95rem]">{symbol}</span>
            )}
            <input
              id="increment-value"
              aria-label={
                mode === 'percent' ? 'Increase by percentage' : 'Increase by amount'
              }
              inputMode="decimal"
              autoComplete="off"
              maxLength={12}
              value={typed}
              placeholder={mode === 'percent' ? '5' : '1000'}
              onChange={(event) => setTyped(cleanNumber(event.target.value))}
              aria-invalid={showErrors && problem !== null}
              className="text-text h-full w-full min-w-0 bg-transparent px-3 text-[0.95rem] font-semibold tabular-nums outline-none"
            />
            {mode === 'percent' && (
              <span className="text-text-muted pr-3 text-[0.95rem]">%</span>
            )}
          </div>
          {mode === 'percent' &&
            INCREMENT_PERCENTS.map((percent) => (
              <button
                key={percent}
                type="button"
                aria-pressed={typed === String(percent)}
                onClick={() => setTyped(String(percent))}
                className={CHIP}
              >
                {percent}%
              </button>
            ))}
        </div>
        {showErrors && problem && <p className={FIELD_ERROR}>{problem}</p>}
      </fieldset>

      {/* 3. What it becomes, as it is typed */}
      <section
        aria-label="New salary"
        aria-live="polite"
        className="border-accent bg-accent-tint/60 border-l-4 px-4 py-3"
      >
        <div className={LABEL}>New salary</div>
        {result ? (
          <>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums">
              <span className="text-text-muted text-[0.9rem] line-through">{now}</span>
              <span aria-hidden="true" className="text-text-muted">
                →
              </span>
              <span className="text-accent text-[1.3rem] font-bold">{after}</span>
            </div>
            <div className="text-success mt-1 inline-flex items-center gap-1.5 text-[0.85rem] font-semibold tabular-nums">
              <TrendingUpIcon width={15} height={15} />
              {increase}
            </div>
          </>
        ) : (
          <p className="text-text-muted m-0 text-[0.85rem]">
            Type the increase to see the new salary.
          </p>
        )}
      </section>

      {/* 4. When and why */}
      <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
        <div>
          <SelectField
            shortList
            id="increment-from"
            label="Starts from"
            value={startsOn}
            options={[{ value: '', label: 'Choose a month' }, ...months]}
            onChange={setStartsOn}
          />
          {showErrors && !startsOn && (
            <p className={FIELD_ERROR}>Choose the month the new salary starts.</p>
          )}
        </div>
        <div>
          <label className={FIELD_LABEL} htmlFor="increment-reason">
            Reason (optional)
          </label>
          <input
            id="increment-reason"
            maxLength={300}
            value={reason}
            placeholder="For example: Annual review"
            onChange={(event) => setReason(event.target.value)}
            className={FIELD_INPUT}
          />
        </div>
      </div>
      <div
        role="group"
        aria-label="Quick reasons"
        className="-mt-2 flex flex-wrap gap-1.5"
      >
        {INCREMENT_REASONS.map((choice) => (
          <button
            key={choice}
            type="button"
            aria-pressed={reason === choice}
            onClick={() => setReason(choice)}
            className={CHIP}
          >
            {choice}
          </button>
        ))}
      </div>
    </AskFrame>
  )
}
