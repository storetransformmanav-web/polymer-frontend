import { useId, useState, type ReactNode } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { ChevronRightIcon, TrendingUpIcon } from '../../../components/ui/icons.tsx'
import type { EmployeeSalaryBody } from '../../../lib/api/payslips.ts'
import type { SalaryChange } from '../../../lib/api/salary.ts'
import { currencySymbol, formatCurrency } from '../../../lib/format.ts'
import { useSaveEmployeeSalary } from '../hooks/usePayroll.ts'
import { FIELD_INPUT } from '../utils/formStyles.ts'
import {
  INCREMENT_AMOUNTS,
  INCREMENT_PERCENTS,
  INCREMENT_REASONS,
  SALARY_PER,
  applyIncrement,
  incrementError,
  monthLabel,
  salaryMonths,
  salaryText,
  type IncrementMode,
} from '../utils/salary.ts'
import { AskFrame } from './PayslipDialogs.tsx'

const KICKER = 'text-text-muted text-[0.7rem] font-bold tracking-wide uppercase'
const ERROR = 'text-danger m-0 text-[0.78rem]'
const CHIP =
  'border-border bg-bg text-text hover:border-accent hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-contrast h-8 cursor-pointer rounded-full border px-3.5 text-[0.82rem] font-semibold tabular-nums transition-colors'

/** Digits and one decimal point only. */
const cleanNumber = (text: string) =>
  text.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')

const percentText = (value: number) =>
  `${value.toLocaleString('en-GB', { maximumFractionDigits: 2 })}%`

/** A quick amount as short money: £500, £1,000, £0.25. */
const shortMoney = (value: number, currency: string) =>
  new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value)

/** One numbered step of the form: a round number, the question, then what answers it. */
function Step({
  number,
  title,
  optional = false,
  children,
}: {
  number: number
  title: string
  optional?: boolean
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2.5">
      <h3
        id={id}
        className="text-text m-0 flex items-center gap-2.5 text-[0.92rem] font-semibold"
      >
        <span
          aria-hidden="true"
          className="bg-accent text-accent-contrast inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[0.74rem] font-bold"
        >
          {number}
        </span>
        {title}
        {optional && (
          <span className="bg-surface text-text-muted rounded-full px-2 py-0.5 text-[0.7rem] font-semibold">
            Optional
          </span>
        )}
      </h3>
      <div className="flex flex-col gap-2.5 sm:pl-[2.125rem]">{children}</div>
    </section>
  )
}

/**
 * Give an employee a salary increment, in three numbered steps: how much (a percentage or an
 * amount, with quick picks sized for the pay type), from which month, and why (optional). The
 * current and the new salary sit side by side at the top and follow what is typed. Only the salary
 * rises — the pay type, tax code and NI category stay as they are (Set salary sets the first salary
 * and its pay type). The new figure is worked out here from what is typed and shown before anything
 * is sent; Review increment says what is missing, then asks, and only "Yes, give increment" sends
 * one `PUT /hr/employees/{ref}` with the new salary, never retried. The backend's refusal shows in
 * the question, which stays open.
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
  const per = SALARY_PER[payType] ?? ''
  const result = applyIncrement(currentSalary, mode, typed)
  const problem = incrementError(currentSalary, mode, typed)
  const startsLabel = monthLabel(startsOn)
  const plannedLabel = planned?.starts_on ? monthLabel(planned.starts_on) : ''
  const now = salaryText(currentSalary, payType, currency)
  const after = result ? salaryText(result.newSalary, payType, currency) : ''
  const increase = result
    ? `+${formatCurrency(result.difference, currency)} (+${percentText(result.percent)})`
    : ''
  const quickPicks =
    mode === 'percent'
      ? INCREMENT_PERCENTS.map((value) => ({ value, label: `+${value}%` }))
      : (INCREMENT_AMOUNTS[payType] ?? []).map((value) => ({
          value,
          label: `+${shortMoney(value, currency)}`,
        }))
  const amountProblem = showErrors ? problem : null
  const monthProblem = showErrors && !startsOn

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
        <div className="flex flex-col gap-4">
          <div className="border-accent bg-accent-tint/60 flex flex-col gap-2 border-l-4 px-4 py-3.5">
            <div className={KICKER}>New salary for {who}</div>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums">
              <span className="text-text-muted text-[0.95rem]">{now}</span>{' '}
              <span aria-hidden="true" className="text-text-muted">
                →
              </span>{' '}
              <strong className="text-accent text-[1.25rem]">{after}</strong>
            </div>
            <span className="bg-success-bg text-success inline-flex items-center gap-1 self-start rounded-full px-2.5 py-0.5 text-[0.8rem] font-semibold tabular-nums">
              <TrendingUpIcon width={13} height={13} />
              {increase}
            </span>
          </div>
          <dl className="border-border m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 border p-4 text-[0.9rem]">
            <dt className="text-text-muted">Employee</dt>
            <dd className="m-0 font-semibold">{who}</dd>
            <dt className="text-text-muted">Starts from</dt>
            <dd className="m-0 font-semibold">1 {startsLabel}</dd>
            <dt className="text-text-muted">Reason</dt>
            <dd className="m-0 break-words">{reason.trim() || '—'}</dd>
            <dt className="text-text-muted">Pay type</dt>
            <dd className="m-0">
              <span className="capitalize">{payType}</span>{' '}
              <span className="text-text-muted">(stays the same)</span>
            </dd>
          </dl>
        </div>
      }
    >
      {/* Before → after, always in view while the form is filled in. */}
      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <section
          aria-label="Current salary"
          className="border-border bg-surface flex flex-col gap-1 border px-4 py-3"
        >
          <div className={KICKER}>Current salary</div>
          <div className="text-text text-[1.3rem] leading-tight font-bold tabular-nums">
            {formatCurrency(currentSalary, currency)}
          </div>
          <div className="text-text-muted text-[0.8rem]">
            {per} · <span className="capitalize">{payType}</span>
          </div>
        </section>
        <span
          aria-hidden="true"
          className="bg-accent-tint text-accent hidden size-8 items-center justify-center self-center rounded-full sm:inline-flex"
        >
          <ChevronRightIcon width={18} height={18} />
        </span>
        <section
          aria-label="New salary"
          aria-live="polite"
          className={`flex flex-col gap-1 border px-4 py-3 transition-colors ${
            result ? 'border-accent bg-accent-tint/60' : 'border-border border-dashed'
          }`}
        >
          <div className={KICKER}>New salary</div>
          {result ? (
            <>
              <div className="text-accent text-[1.3rem] leading-tight font-bold tabular-nums">
                {formatCurrency(result.newSalary, currency)}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8rem]">
                <span className="text-text-muted">{per}</span>
                <span className="bg-success-bg text-success inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold tabular-nums">
                  <TrendingUpIcon width={13} height={13} />
                  {increase}
                </span>
              </div>
            </>
          ) : (
            <p className="text-text-muted m-0 text-[0.84rem] leading-snug">
              Choose the increase below to see the new salary.
            </p>
          )}
        </section>
      </div>

      {planned && (
        <FormMessage tone="info">
          {`A salary change is already planned from ${plannedLabel} (${
            planned.salary_text ||
            salaryText(planned.salary, planned.salary_type ?? payType, currency)
          }). This increment is worked out from the current salary.`}
        </FormMessage>
      )}

      <Step number={1} title="How much is the increase?">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div
            role="radiogroup"
            aria-label="Increase by"
            className="border-border bg-surface flex shrink-0 gap-1 rounded-lg border p-1"
          >
            {(
              [
                ['percent', 'Percentage (%)'],
                ['amount', `Amount (${symbol})`],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className="has-checked:bg-accent has-checked:text-accent-contrast text-text-muted hover:text-text has-focus-visible:ring-accent relative flex h-9 flex-1 cursor-pointer items-center justify-center rounded-md px-4 text-[0.84rem] font-semibold whitespace-nowrap transition-colors has-focus-visible:ring-2"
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
          <div
            className={`bg-bg focus-within:border-accent flex h-11 min-w-0 flex-1 items-center rounded-lg border ${
              amountProblem ? 'border-danger' : 'border-border'
            }`}
          >
            {mode === 'amount' && (
              <span className="text-text-muted pl-3.5 text-[1rem] font-semibold">
                {symbol}
              </span>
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
              placeholder={mode === 'percent' ? 'e.g. 4.5' : 'e.g. 1500'}
              onChange={(event) => setTyped(cleanNumber(event.target.value))}
              aria-invalid={amountProblem !== null}
              className="text-text placeholder:text-text-muted/60 h-full w-full min-w-0 bg-transparent px-3.5 text-[1rem] font-semibold tabular-nums outline-none placeholder:font-normal"
            />
            {mode === 'percent' && (
              <span className="text-text-muted pr-3.5 text-[1rem] font-semibold">%</span>
            )}
          </div>
        </div>
        {quickPicks.length > 0 && (
          <div
            role="group"
            aria-label="Quick picks"
            className="flex flex-wrap items-center gap-2"
          >
            <span aria-hidden="true" className="text-text-muted text-[0.8rem]">
              Quick pick:
            </span>
            {quickPicks.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={typed !== '' && Number(typed) === value}
                onClick={() => setTyped(String(value))}
                className={CHIP}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {amountProblem && <p className={ERROR}>{amountProblem}</p>}
      </Step>

      <Step number={2} title="When does it start?">
        <div className="sm:max-w-xs">
          <SelectField
            shortList
            hideLabel
            id="increment-from"
            label="Starts from"
            value={startsOn}
            options={[{ value: '', label: 'Choose a month' }, ...months]}
            onChange={setStartsOn}
          />
        </div>
        {monthProblem ? (
          <p className={ERROR}>Choose the month the new salary starts.</p>
        ) : (
          <p className="text-text-muted m-0 text-[0.8rem]">
            The new salary is paid from the 1st of that month.
          </p>
        )}
      </Step>

      <Step number={3} title="Why is it given?" optional>
        <div role="group" aria-label="Quick reasons" className="flex flex-wrap gap-2">
          {INCREMENT_REASONS.map((choice) => (
            <button
              key={choice}
              type="button"
              aria-pressed={reason === choice}
              onClick={() => setReason(reason === choice ? '' : choice)}
              className={CHIP}
            >
              {choice}
            </button>
          ))}
        </div>
        <input
          id="increment-reason"
          aria-label="Reason (optional)"
          maxLength={300}
          value={reason}
          placeholder="Or type your own reason"
          onChange={(event) => setReason(event.target.value)}
          className={FIELD_INPUT}
        />
      </Step>
    </AskFrame>
  )
}
