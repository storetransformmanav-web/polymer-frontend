import { useState, type ReactNode } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { Sensitive } from '../../../components/ui/Sensitive.tsx'
import {
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  CoinsIcon,
  TrashIcon,
  UserIcon,
} from '../../../components/ui/icons.tsx'
import { ROW_ACTION_DANGER, ROW_ACTION_ICON } from '../../../components/ui/rowActions.ts'
import type { SalaryChange, SalaryRecord } from '../../../lib/api/salary.ts'
import { useDeleteSalaryChange } from '../hooks/usePayroll.ts'
import { stampText } from '../utils/format.ts'
import { salaryText } from '../utils/salary.ts'

const BUTTON =
  'cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

/** A calendar day (`2027-01-01`), shown without a time zone shifting it. */
function dayText(day: string): string {
  const date = new Date(`${day}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return day
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/** The backend's words for a salary, else its amount ("£2,500.00 a month"); £0.00 when it sent neither. */
function salaryWords(change: SalaryChange, currency: string): string {
  return (
    change.salary_text || salaryText(change.salary, change.salary_type ?? '', currency)
  )
}

/**
 * The planned salary as a small card: a calendar tile, "Next salary", the pay and the day it starts.
 * `note` adds a line under it; `children` go at its right (the Delete button and its question).
 */
export function NextSalaryCard({
  change,
  currency,
  note,
  className = '',
  children,
}: {
  change: SalaryChange
  currency: string
  note?: string
  className?: string
  children?: ReactNode
}) {
  const from = change.starts_on ? dayText(change.starts_on) : ''
  return (
    <div
      className={`border-border flex items-center gap-3 rounded-[12px] border p-3 ${className}`}
    >
      <span className="bg-warning-bg text-warning inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]">
        <CalendarIcon width={18} height={18} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-text-muted text-[0.7rem] font-bold tracking-wide uppercase">
          Next salary
        </span>
        <span className="text-[0.88rem] font-bold">
          <Sensitive label="next salary">{salaryWords(change, currency)}</Sensitive>
        </span>
        {from && <span className="text-text-muted text-[0.76rem]">From {from}</span>}
        {note && <span className="text-text-muted mt-1 text-[0.76rem]">{note}</span>}
      </div>
      {children}
    </div>
  )
}

/** The planned salary, with a Delete button that asks first. */
export function NextSalary({
  change,
  employeeRef,
  currency,
  onDone,
  canDelete = true,
}: {
  change: SalaryChange
  employeeRef: string
  currency: string
  onDone: (message: string) => void
  canDelete?: boolean
}) {
  const { save, isSaving, error, reset } = useDeleteSalaryChange()
  const [asking, setAsking] = useState(false)
  const pay = salaryWords(change, currency)
  const from = change.starts_on ? dayText(change.starts_on) : ''

  async function remove() {
    try {
      const answer = await save({ ref: employeeRef, startsOn: change.starts_on ?? '' })
      setAsking(false)
      onDone(answer.message || 'Planned salary change removed.')
    } catch {
      // The backend's message shows in the question, which stays open.
    }
  }

  return (
    <NextSalaryCard change={change} currency={currency} className="mt-1">
      {canDelete && change.starts_on && (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label="Delete"
          title="Delete the planned salary"
          onClick={() => {
            reset()
            setAsking(true)
          }}
          className={`${ROW_ACTION_DANGER} text-danger shrink-0`}
        >
          <TrashIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
        </button>
      )}
      {asking && (
        <Dialog
          title="Delete the planned salary?"
          role="alertdialog"
          onClose={() => setAsking(false)}
          closeDisabled={isSaving}
          footer={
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
                onClick={() => void remove()}
                className={`${BUTTON} bg-danger border-transparent text-white`}
              >
                {isSaving ? 'Deleting…' : 'Yes, delete'}
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <p className="m-0 text-[0.9rem]">
              The salary of <strong>{pay}</strong> from <strong>{from}</strong> will be
              removed.
            </p>
            {error && <FormMessage tone="error">{error}</FormMessage>}
          </div>
        </Dialog>
      )}
    </NextSalaryCard>
  )
}

const STATUS: Record<string, { icon: typeof ClockIcon; classes: string }> = {
  planned: { icon: CalendarIcon, classes: 'bg-warning-bg text-warning' },
  current: { icon: CheckCircleIcon, classes: 'bg-accent-tint text-accent' },
}
const PAST = { icon: ClockIcon, classes: 'bg-surface text-text-muted' }

function HistoryCard({ change, currency }: { change: SalaryChange; currency: string }) {
  const status = change.status ? (STATUS[change.status.toLowerCase()] ?? PAST) : null
  const Icon = change.starts_on ? CalendarIcon : CoinsIcon
  const up = change.change_text?.startsWith('+')
  const down = /^[-−]/.test(change.change_text ?? '')

  return (
    <li className="border-border bg-bg flex items-start gap-3 rounded-[12px] border p-3 sm:gap-4 sm:p-4">
      <span className="bg-accent-tint text-accent inline-flex size-11 shrink-0 items-center justify-center rounded-[10px]">
        <Icon width={22} height={22} />
      </span>

      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="text-[0.98rem] font-bold">
          {change.starts_on ? dayText(change.starts_on) : 'Since joining'}
        </span>
        <span className="text-[0.9rem] font-medium">
          <Sensitive label="salary">{salaryWords(change, currency)}</Sensitive>
        </span>
        {(change.reason || change.change_text) && (
          <div className="flex flex-wrap items-center gap-2 text-[0.82rem]">
            {change.reason && (
              <span className="bg-surface border-border inline-block rounded-md border px-2 py-0.5 font-semibold break-words first-letter:uppercase">
                {change.reason}
              </span>
            )}
            {change.change_text && (
              <span
                className={`font-semibold ${up ? 'text-accent' : down ? 'text-danger' : 'text-text-muted'}`}
              >
                <Sensitive label="salary change">{change.change_text}</Sensitive>
              </span>
            )}
          </div>
        )}
        {(change.changedBy || change.changed_at) && (
          <div className="text-text-muted divide-border mt-1 flex flex-wrap items-center gap-y-1 divide-x text-[0.78rem]">
            {change.changedBy && (
              <span className="inline-flex items-center gap-1.5 pr-3 last:pr-0">
                <UserIcon width={15} height={15} />
                {change.changedBy}
              </span>
            )}
            {change.changed_at && (
              <span className="inline-flex items-center gap-1.5 pl-3 first:pl-0">
                <CalendarIcon width={15} height={15} />
                {stampText(change.changed_at)}
              </span>
            )}
          </div>
        )}
      </div>

      {status && (
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[0.78rem] font-bold ${status.classes}`}
        >
          <status.icon width={15} height={15} />
          <span className="capitalize">{change.status}</span>
        </span>
      )}
    </li>
  )
}

/** Every salary change, newest first, as the backend sends it. */
export function SalaryHistory({
  record,
  error,
  onRetry,
  currency = 'GBP',
}: {
  record: SalaryRecord | null
  error: string | null
  onRetry: () => void
  currency?: string
}) {
  if (error) {
    return (
      <div className="flex flex-col items-start gap-2">
        <FormMessage tone="error">{error}</FormMessage>
        <button
          type="button"
          onClick={onRetry}
          className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
        >
          Try again
        </button>
      </div>
    )
  }
  if (!record) {
    return (
      <div className="bg-border h-24 animate-pulse rounded-[12px]" aria-busy="true" />
    )
  }
  if (record.history.length === 0) {
    return <p className="text-text-muted m-0 text-[0.82rem]">No salary history.</p>
  }
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {record.history.map((change, index) => (
        <HistoryCard
          key={`${change.starts_on}-${index}`}
          change={change}
          currency={currency}
        />
      ))}
    </ul>
  )
}
