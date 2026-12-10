import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  CalendarCheckIcon,
  CheckIcon,
  SpinnerIcon,
} from '../../../components/ui/icons.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { LeaveTypeSetting, LeaveTypeUpdateBody } from '../../../lib/api/leave.ts'
import { useUpdateLeaveType } from '../hooks/useLeaveTypes.ts'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const INPUT =
  'bg-bg text-text focus-visible:outline-accent h-10 w-full min-w-0 rounded-lg border px-2.5 text-[0.88rem] font-normal focus-visible:outline-2 disabled:opacity-60'
const LABEL = 'text-text flex flex-col gap-1 text-[0.8rem] font-semibold'
const FORM_ID = 'edit-leave-type-form'
const MAX_DAYS = 366

/**
 * Edits one leave type (`PUT /hr/settings/leave-types/{code}`). The code can't change. Only the
 * fields that differ from what the list shows are sent; nothing is sent when nothing changed.
 * A refusal shows the backend's message and keeps what was typed.
 */
export function EditLeaveTypeDialog({
  type,
  onSaved,
  onClose,
}: {
  type: LeaveTypeSetting
  onSaved: (message: string) => void
  onClose: () => void
}) {
  const update = useUpdateLeaveType()
  const [name, setName] = useState(type.name)
  const [days, setDays] = useState(
    type.daysPerYear === null ? '' : String(type.daysPerYear),
  )
  const [paid, setPaid] = useState(type.paid ?? true)
  const [active, setActive] = useState(type.active ?? true)
  const [color, setColor] = useState(type.color)
  const [checked, setChecked] = useState(false)

  const daysNumber = days.trim() === '' ? null : Number(days)
  const nameProblem = checked && !name.trim() ? 'Enter the leave type name.' : null
  const daysProblem =
    checked &&
    daysNumber !== null &&
    (!Number.isFinite(daysNumber) ||
      daysNumber < 0 ||
      daysNumber > MAX_DAYS ||
      daysNumber * 2 !== Math.round(daysNumber * 2))
      ? `Use 0 to ${MAX_DAYS} days, in whole or half days.`
      : null

  function submit(event: FormEvent) {
    event.preventDefault()
    if (update.isPending) return
    setChecked(true)
    if (!name.trim()) return
    if (daysNumber !== null) {
      if (!Number.isFinite(daysNumber) || daysNumber < 0 || daysNumber > MAX_DAYS) return
      if (daysNumber * 2 !== Math.round(daysNumber * 2)) return
    }
    const body: LeaveTypeUpdateBody = {}
    if (name.trim() !== type.name) body.name = name.trim()
    if (paid !== (type.paid ?? true)) body.paid = paid
    if (active !== (type.active ?? true)) body.active = active
    if (daysNumber !== null && daysNumber !== type.daysPerYear)
      body.days_per_year = daysNumber
    if (color && color !== type.color) body.color = color
    if (Object.keys(body).length === 0) {
      onClose()
      return
    }
    update.mutate(
      { code: type.code, body },
      { onSuccess: (answer) => onSaved(answer.message) },
    )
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
      title={`Edit leave type ${type.code}`}
      role="dialog"
      banded
      onClose={onClose}
      closeDisabled={update.isPending}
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
            disabled={update.isPending}
            onClick={onClose}
            className={`${BUTTON} border-border-strong bg-bg text-text hover:border-accent`}
          >
            Cancel
          </button>
          <button
            type="submit"
            form={FORM_ID}
            disabled={update.isPending}
            className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
          >
            {update.isPending ? (
              <SpinnerIcon width={15} height={15} className="animate-spin" />
            ) : (
              <CheckIcon width={15} height={15} />
            )}
            {update.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-3">
        <div className="grid grid-cols-[7rem_1fr] gap-3">
          <label className={LABEL}>
            Code
            <input
              type="text"
              value={type.code}
              disabled
              readOnly
              className={`${INPUT} border-border-strong uppercase`}
            />
          </label>
          <label className={LABEL}>
            Name
            <input
              data-autofocus
              type="text"
              maxLength={100}
              value={name}
              disabled={update.isPending}
              aria-invalid={nameProblem ? true : undefined}
              onChange={(event) => setName(event.target.value)}
              className={field(nameProblem)}
            />
            {problemText(nameProblem)}
          </label>
        </div>
        <label className={LABEL}>
          Days per year
          <input
            type="text"
            inputMode="decimal"
            maxLength={6}
            value={days}
            disabled={update.isPending}
            aria-invalid={daysProblem ? true : undefined}
            onChange={(event) => setDays(event.target.value.replace(/[^0-9.]/g, ''))}
            className={field(daysProblem)}
          />
          {problemText(daysProblem)}
          <span className="text-text-muted text-[0.72rem] font-normal">
            A lower allowance doesn&apos;t touch approved leave; it applies to new
            requests.
          </span>
        </label>
        <div className="grid grid-cols-3 gap-3">
          <label className={LABEL}>
            Pay
            <select
              value={paid ? 'paid' : 'unpaid'}
              disabled={update.isPending}
              onChange={(event) => setPaid(event.target.value === 'paid')}
              className={`${INPUT} border-border-strong`}
            >
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </label>
          <label className={LABEL}>
            Status
            <select
              value={active ? 'active' : 'inactive'}
              disabled={update.isPending}
              onChange={(event) => setActive(event.target.value === 'active')}
              className={`${INPUT} border-border-strong`}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
          <label className={LABEL}>
            Colour
            <input
              type="color"
              value={color || '#4a7c59'}
              disabled={update.isPending}
              onChange={(event) => setColor(event.target.value)}
              className={`${INPUT} border-border-strong cursor-pointer p-1`}
            />
          </label>
        </div>
      </form>
      {update.isError && (
        <FormMessage tone="error">{toUserMessage(update.error)}</FormMessage>
      )}
    </Dialog>,
    document.body,
  )
}
