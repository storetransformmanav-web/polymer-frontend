import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  CalendarIcon,
  ClockIcon,
  FileTextIcon,
  TagIcon,
  UsersIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import type { LeaveApplyBody, LeaveType } from '../../../lib/api/leave.ts'
import { useEmployeeLeave, useLeaveEmployees } from '../hooks/useAssignLeave.ts'
import { useApplyLeave, useLeavePreview } from '../hooks/useLeaveWrites.ts'
import { datesText, leaveTypeName, nextDay, returnDateToSend } from '../utils/format.ts'
import { LeaveStatusBadge } from './LeaveStatusBadge.tsx'

const HEADING =
  'text-text-muted flex items-center gap-2 text-[0.72rem] font-bold uppercase tracking-wider'
const FIELD =
  'border-border bg-surface text-text focus:border-accent h-11 w-full rounded-xl border px-3.5 text-[0.88rem] font-normal outline-none'
const RECENT_MAX = 5
const REASON_MAX = 500

type Half = '' | 'am' | 'pm'

interface LeaveAssignDialogProps {
  /** The leave types the backend lists (the list answer's, else the signed-in person's). */
  leaveTypes: LeaveType[]
  onClose: () => void
  onDone: (message: string) => void
}

/** A radio drawn as a pill: the chosen one is outlined in the accent colour. */
function Choice({
  name,
  checked,
  onSelect,
  children,
  title,
}: {
  name: string
  checked: boolean
  onSelect: () => void
  children: ReactNode
  title?: string
}) {
  return (
    <label
      title={title}
      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-[0.85rem] transition-colors has-[:focus-visible]:outline-2 ${
        checked
          ? 'border-accent bg-accent-tint text-accent font-bold'
          : 'border-border bg-bg text-text hover:border-accent font-semibold'
      }`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        className="accent-accent size-4 cursor-pointer"
      />
      {children}
    </label>
  )
}

/**
 * HRMS → Leave → All employees → **Assign leave**: HR submits a leave request on an employee's
 * behalf. A window with the form on the left (employee, leave type, full or half day, dates, reason)
 * and the chosen employee's **Remaining leaves** and **Recent leaves** on the right
 * (`GET /hr/leave/employees/{ref}`). Once the dates are in, `POST /hr/leave/preview` counts the days
 * and says whether they fit; only **Assign leave** sends `POST /hr/leave` with `employee` (never
 * retried), and a refusal shows the backend's message while the window stays open. The employees,
 * leave types, balances and every word of the preview are the backend's.
 */
export function LeaveAssignDialog({
  leaveTypes,
  onClose,
  onDone,
}: LeaveAssignDialogProps) {
  const { apply, isApplying, error, reset } = useApplyLeave()
  const people = useLeaveEmployees(true)
  const [employee, setEmployee] = useState('')
  const [type, setType] = useState('')
  const [half, setHalf] = useState(false)
  const [part, setPart] = useState<Half>('am')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('')
  const panel = useRef<HTMLDivElement>(null)

  const status = useEmployeeLeave(employee)
  const types = status.data?.leaveTypes.length ? status.data.leaveTypes : leaveTypes

  const closeDisabled = isApplying
  const closeRef = useRef(onClose)
  const disabledRef = useRef(closeDisabled)
  useEffect(() => {
    closeRef.current = onClose
    disabledRef.current = closeDisabled
  })
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>('select')?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !disabledRef.current) closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (opener?.isConnected) opener.focus()
    }
  }, [])

  // A half day is a single day: the end date is not used.
  const rangeBackwards = Boolean(!half && start && end && end <= start)

  const body = useMemo<LeaveApplyBody | null>(() => {
    if (!employee || !type || !start || rangeBackwards) return null
    return {
      employee,
      leave_type: type,
      start_date: start,
      // "To" is the day back at work: the same day for a half day, the next day when left empty.
      return_date: returnDateToSend(start, end, Boolean(half)),
      ...(half && part ? { half_day: part } : {}),
    }
  }, [employee, type, start, end, half, part, rangeBackwards])
  const check = useLeavePreview(body)
  const blocked =
    !body || check.isChecking || Boolean(check.error) || check.preview?.fits === false

  async function submit() {
    if (!body) return
    try {
      const answer = await apply({
        ...body,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      })
      onDone(answer.message || 'The leave was assigned.')
    } catch {
      // Shown below as `error`; the window stays open.
    }
  }

  const selected = people.employees.find((person) => person.ref === employee)
  const recent = (status.data?.items ?? []).slice(0, RECENT_MAX)

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !closeDisabled) onClose()
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Assign leave"
        className="border-border bg-bg flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-3xl border shadow-2xl"
      >
        <header className="border-border bg-surface flex items-start justify-between gap-4 border-b px-6 py-5 sm:px-8">
          <div className="min-w-0">
            <h2 className="text-text m-0 text-[1.3rem] font-extrabold tracking-tight uppercase">
              Assign leave
            </h2>
            <p className="text-text-muted m-0 mt-1 text-[0.72rem] font-medium tracking-wider uppercase">
              Submit a leave request on behalf of an employee
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            disabled={closeDisabled}
            className="text-text-muted hover:text-text cursor-pointer border-none bg-transparent p-1 disabled:opacity-50"
          >
            <XIcon width={20} height={20} />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_21rem]">
          <form
            className="flex flex-col gap-5 p-6 sm:px-8"
            onSubmit={(event) => {
              event.preventDefault()
              if (!blocked && !isApplying) void submit()
            }}
          >
            <SelectField
              id="assign-leave-employee"
              label="Select employee"
              icon={UsersIcon}
              value={employee}
              disabled={people.isLoading}
              options={[
                {
                  value: '',
                  label: people.isLoading ? 'Loading employees…' : 'Select an employee',
                },
                ...people.employees.map((person) => ({
                  value: person.ref,
                  label: person.code ? `${person.name} (${person.code})` : person.name,
                })),
              ]}
              onChange={(value) => {
                reset()
                setEmployee(value)
              }}
            />
            {people.error && <FormMessage tone="error">{people.error}</FormMessage>}

            <fieldset className="m-0 flex flex-col gap-2.5 border-none p-0">
              <legend className={`${HEADING} mb-2.5 p-0`}>
                <TagIcon width={14} height={14} />
                Leave type
              </legend>
              <div className="flex flex-wrap gap-2.5">
                {types.map((option) => (
                  <Choice
                    key={option.code}
                    name="assign-leave-type"
                    title={option.name}
                    checked={type === option.code}
                    onSelect={() => {
                      reset()
                      setType(option.code)
                    }}
                  >
                    {option.code}
                  </Choice>
                ))}
                {types.length === 0 && (
                  <span className="text-text-muted text-[0.85rem]">
                    No leave types are available.
                  </span>
                )}
              </div>
            </fieldset>

            <fieldset className="m-0 flex flex-col gap-2.5 border-none p-0">
              <legend className={`${HEADING} mb-2.5 p-0`}>
                <ClockIcon width={14} height={14} />
                Leave duration
              </legend>
              <div className="flex flex-wrap gap-2.5">
                <Choice
                  name="assign-leave-duration"
                  checked={!half}
                  onSelect={() => {
                    reset()
                    setHalf(false)
                  }}
                >
                  Full Day
                </Choice>
                <Choice
                  name="assign-leave-duration"
                  checked={half}
                  onSelect={() => {
                    reset()
                    setHalf(true)
                  }}
                >
                  Half Day
                </Choice>
                {half && (
                  <div className="ml-auto w-44 min-w-0">
                    <SelectField
                      compact
                      id="assign-leave-part"
                      label="Part of the day"
                      hideLabel
                      value={part}
                      options={[
                        { value: 'am', label: 'Morning only' },
                        { value: 'pm', label: 'Afternoon only' },
                      ]}
                      onChange={(value) => setPart(value as Half)}
                    />
                  </div>
                )}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-2">
                <span className={HEADING}>
                  <CalendarIcon width={14} height={14} />
                  From date
                </span>
                <input
                  type="date"
                  value={start}
                  onChange={(event) => {
                    reset()
                    setStart(event.target.value)
                  }}
                  className={FIELD}
                />
              </label>
              <label className="flex flex-col gap-2">
                <span className={HEADING}>
                  <CalendarIcon width={14} height={14} />
                  To (Return-to-work date)
                </span>
                <input
                  type="date"
                  // A half day is one day: the end date follows the start date.
                  value={half ? start : end}
                  min={nextDay(start) || undefined}
                  disabled={half}
                  onChange={(event) => {
                    reset()
                    setEnd(event.target.value)
                  }}
                  className={`${FIELD} disabled:cursor-not-allowed disabled:opacity-50`}
                />
              </label>
            </div>
            {rangeBackwards && (
              <FormMessage tone="error">
                The return-to-work date must be after the first day off. For one day off,
                return the next day.
              </FormMessage>
            )}

            <label className="flex flex-col gap-2">
              <span className={HEADING}>
                <FileTextIcon width={14} height={14} />
                Reason for leave
              </span>
              <textarea
                rows={3}
                maxLength={REASON_MAX}
                value={reason}
                placeholder="Provide a brief reason for the leave request..."
                onChange={(event) => setReason(event.target.value)}
                className="border-border bg-surface text-text placeholder:text-text-muted focus:border-accent resize-none rounded-xl border px-3.5 py-3 text-[0.88rem] font-normal outline-none"
              />
            </label>

            {check.isChecking && (
              <p role="status" className="text-text-muted m-0 text-[0.82rem]">
                Checking the balance…
              </p>
            )}
            {check.preview && !check.isChecking && (
              <p
                role="status"
                className={`m-0 rounded-xl px-3.5 py-2.5 text-[0.84rem] ${
                  check.preview.fits
                    ? 'bg-accent-tint text-accent'
                    : 'bg-danger-bg text-danger'
                }`}
              >
                {check.preview.message ||
                  [
                    check.preview.days !== null
                      ? `${check.preview.days} day${check.preview.days === 1 ? '' : 's'}`
                      : '',
                    check.preview.datesLabel,
                    check.preview.balanceLabel,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
              </p>
            )}
            {check.error && <FormMessage tone="error">{check.error}</FormMessage>}
            {error && <FormMessage tone="error">{error}</FormMessage>}

            <button
              type="submit"
              disabled={blocked || isApplying}
              className="bg-accent text-accent-contrast hover:bg-accent-hover h-12 w-full cursor-pointer rounded-xl border-none text-[0.9rem] font-extrabold tracking-wider uppercase shadow-md transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isApplying ? 'Assigning…' : 'Assign leave'}
            </button>
          </form>

          <aside
            aria-label="Employee status"
            className="border-border bg-surface/60 flex flex-col gap-5 border-t p-6 lg:border-t-0 lg:border-l"
          >
            <div>
              <h3 className="text-text m-0 text-[1.05rem] font-extrabold uppercase">
                Employee status
              </h3>
              <p className="text-text-muted m-0 mt-1 text-[0.7rem] font-medium tracking-wider uppercase">
                Balances &amp; history
              </p>
            </div>

            <section className="border-border bg-bg rounded-2xl border p-4 shadow-sm">
              <h4 className="text-text-muted m-0 mb-3 text-[0.68rem] font-bold tracking-wider uppercase">
                Remaining leaves
              </h4>
              {!employee ? (
                <p className="text-text-muted m-0 text-[0.82rem]">
                  Select an employee to see balances.
                </p>
              ) : status.isLoading ? (
                <p role="status" className="text-text-muted m-0 text-[0.82rem]">
                  Loading…
                </p>
              ) : status.error ? (
                <FormMessage tone="error">{status.error}</FormMessage>
              ) : (status.data?.balances.length ?? 0) === 0 ? (
                <p className="text-text-muted m-0 text-[0.82rem]">No balances to show.</p>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {status.data?.balances.map((balance) => (
                    <li
                      key={balance.code || balance.name}
                      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[0.82rem]"
                    >
                      <span className="flex min-w-0 items-center gap-2 font-semibold">
                        <span
                          aria-hidden="true"
                          className={`size-2.5 shrink-0 rounded-full ${balance.color ? '' : 'bg-accent'}`}
                          style={
                            balance.color ? { backgroundColor: balance.color } : undefined
                          }
                        />
                        <span className="truncate" title={balance.name}>
                          {balance.name}
                        </span>
                      </span>
                      <span className="text-text-muted shrink-0 text-right">
                        {balance.label ||
                          (balance.remaining !== null ? String(balance.remaining) : '—')}
                      </span>
                      {balance.allowanceNote ? (
                        <span className="text-text-muted basis-full text-[0.7rem] leading-snug">
                          {balance.allowanceNote}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h4 className="text-text-muted m-0 mb-3 text-[0.68rem] font-bold tracking-wider uppercase">
                Recent leaves
              </h4>
              {!employee ? (
                <p className="text-text-muted m-0 text-[0.82rem]">
                  Select an employee to see history.
                </p>
              ) : status.isLoading ? (
                <p className="text-text-muted m-0 text-[0.82rem]">Loading…</p>
              ) : recent.length === 0 ? (
                <p className="text-text-muted m-0 text-[0.82rem]">
                  {selected ? `${selected.name} has no leave yet.` : 'No leave yet.'}
                </p>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {recent.map((item) => (
                    <li
                      key={item.id}
                      className="border-border bg-bg flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[0.8rem]"
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-semibold">
                          {leaveTypeName(item)}
                        </span>
                        <span className="text-text-muted truncate">
                          {datesText(item)}
                        </span>
                      </span>
                      <LeaveStatusBadge item={item} className="shrink-0" />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>,
    document.body,
  )
}
