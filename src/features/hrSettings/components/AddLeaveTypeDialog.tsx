import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  CalendarCheckIcon,
  PlusIcon,
  SpinnerIcon,
} from '../../../components/ui/icons.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { LeaveTypeBody } from '../../../lib/api/leave.ts'
import { useAddLeaveType } from '../hooks/useLeaveTypes.ts'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const INPUT =
  'bg-bg text-text focus-visible:outline-accent h-10 w-full min-w-0 rounded-lg border px-2.5 text-[0.88rem] font-normal focus-visible:outline-2 disabled:opacity-60'
const LABEL = 'text-text flex flex-col gap-1 text-[0.8rem] font-semibold'
const FORM_ID = 'add-leave-type-form'
const MAX_DAYS = 366

/**
 * A new leave type: a short code (AL, CL, SL…), a name, the yearly allowance (empty = no limit),
 * paid or unpaid and an optional colour. "Add leave type" is the only thing that sends it; a refusal
 * (a code that already exists…) shows the backend's message and keeps what was typed.
 */
export function AddLeaveTypeDialog({
  onAdded,
  onClose,
}: {
  onAdded: (message: string) => void
  onClose: () => void
}) {
  const add = useAddLeaveType()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [days, setDays] = useState('')
  const [paid, setPaid] = useState(true)
  const [color, setColor] = useState('')
  const [checked, setChecked] = useState(false)

  const daysNumber = days.trim() === '' ? null : Number(days)
  const codeProblem = checked && !code.trim() ? 'Enter a short code, e.g. AL.' : null
  const nameProblem = checked && !name.trim() ? 'Enter the leave type name.' : null
  const daysProblem =
    checked &&
    daysNumber !== null &&
    (!Number.isFinite(daysNumber) ||
      daysNumber < 0 ||
      daysNumber > MAX_DAYS ||
      daysNumber * 2 !== Math.round(daysNumber * 2))
      ? `Use 0 to ${MAX_DAYS} days, in whole or half days — or leave it empty for no limit.`
      : null

  function submit(event: FormEvent) {
    event.preventDefault()
    if (add.isPending) return
    setChecked(true)
    if (!code.trim() || !name.trim()) return
    if (daysNumber !== null) {
      if (!Number.isFinite(daysNumber) || daysNumber < 0 || daysNumber > MAX_DAYS) return
      if (daysNumber * 2 !== Math.round(daysNumber * 2)) return
    }
    const body: LeaveTypeBody = {
      code: code.trim().toUpperCase(),
      name: name.trim(),
      paid,
      ...(daysNumber !== null ? { days_per_year: daysNumber } : {}),
      ...(color ? { color } : {}),
    }
    add.mutate(body, { onSuccess: (answer) => onAdded(answer.message) })
  }

  const field = (problem: string | null) =>
    `${INPUT} ${problem ? 'border-danger' : 'border-border-strong'}`
  const problemText = (problem: string | null) =>
    problem && (
      <span role="alert" className="text-danger text-[0.74rem] font-medium">
        {problem}
      </span>
    )

  return createPortal(
    <Dialog
      title="Add leave type"
      role="dialog"
      banded
      onClose={onClose}
      closeDisabled={add.isPending}
      icon={
        <span
          aria-hidden="true"
          className="bg-accent-tint text-accent border-accent/20 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
        >
          <CalendarCheckIcon width={17} height={17} />
        </span>
      }
      footer={
        <>
          <button
            type="button"
            disabled={add.isPending}
            onClick={onClose}
            className={`${BUTTON} border-border-strong bg-bg text-text hover:border-accent`}
          >
            Cancel
          </button>
          <button
            type="submit"
            form={FORM_ID}
            disabled={add.isPending}
            className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
          >
            {add.isPending ? (
              <SpinnerIcon width={15} height={15} className="animate-spin" />
            ) : (
              <PlusIcon width={15} height={15} />
            )}
            {add.isPending ? 'Adding…' : 'Add leave type'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-3">
        <div className="grid grid-cols-[7rem_1fr] gap-3">
          <label className={LABEL}>
            Code
            <input
              data-autofocus
              type="text"
              maxLength={10}
              value={code}
              disabled={add.isPending}
              aria-invalid={codeProblem ? true : undefined}
              onChange={(event) => setCode(event.target.value)}
              className={`${field(codeProblem)} uppercase`}
            />
            {problemText(codeProblem)}
          </label>
          <label className={LABEL}>
            Name
            <input
              type="text"
              maxLength={100}
              value={name}
              disabled={add.isPending}
              aria-invalid={nameProblem ? true : undefined}
              onChange={(event) => setName(event.target.value)}
              className={field(nameProblem)}
            />
            {problemText(nameProblem)}
          </label>
        </div>
        <label className={LABEL}>
          Days per year (empty = no limit)
          <input
            type="text"
            inputMode="decimal"
            maxLength={6}
            value={days}
            disabled={add.isPending}
            aria-invalid={daysProblem ? true : undefined}
            onChange={(event) => setDays(event.target.value.replace(/[^0-9.]/g, ''))}
            className={field(daysProblem)}
          />
          {problemText(daysProblem)}
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>
            Pay
            <select
              value={paid ? 'paid' : 'unpaid'}
              disabled={add.isPending}
              onChange={(event) => setPaid(event.target.value === 'paid')}
              className={`${INPUT} border-border-strong`}
            >
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </label>
          <label className={LABEL}>
            Colour (optional)
            <input
              type="color"
              value={color || '#4a7c59'}
              disabled={add.isPending}
              onChange={(event) => setColor(event.target.value)}
              className={`${INPUT} border-border-strong cursor-pointer p-1`}
            />
          </label>
        </div>
      </form>
      {add.isError && <FormMessage tone="error">{toUserMessage(add.error)}</FormMessage>}
    </Dialog>,
    document.body,
  )
}
