import { MAX_TEXT } from '../../../lib/inputLimits.ts'
import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { CheckField } from '../../../components/ui/CheckField.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { CalendarIcon, PlusIcon, SpinnerIcon } from '../../../components/ui/icons.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { HrHolidaySaved } from '../../../lib/api/endpoints.ts'
import { useAddHoliday } from '../hooks/useHrSettingsWrites.ts'
import { openPicker } from '../utils/openPicker.ts'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const INPUT =
  'bg-bg text-text focus-visible:outline-accent h-10 w-full min-w-0 rounded-lg border px-2.5 text-[0.88rem] font-normal focus-visible:outline-2 disabled:opacity-60'
const FORM_ID = 'add-holiday-form'

/**
 * A new holiday: its date and name, nothing filled in beforehand. "Add holiday" is the only
 * thing that sends it; a refusal shows the backend's message here and keeps what was typed.
 */
export function AddHolidayDialog({
  onAdded,
  onClose,
}: {
  /** The backend saved it: its answer, and the date that was sent. */
  onAdded: (answer: HrHolidaySaved, date: string) => void
  onClose: () => void
}) {
  const add = useAddHoliday()
  const [date, setDate] = useState('')
  const [name, setName] = useState('')
  const [checked, setChecked] = useState(false)
  const [notify, setNotify] = useState(true)

  const dateProblem = checked && !date ? 'Choose a date.' : null
  const nameProblem = checked && !name.trim() ? 'Enter the holiday name.' : null

  function submit(event: FormEvent) {
    event.preventDefault()
    if (add.isPending) return
    setChecked(true)
    if (!date || !name.trim()) return
    add.mutate(
      { date, name: name.trim(), notify_staff: notify },
      { onSuccess: (answer) => onAdded(answer, date) },
    )
  }

  return createPortal(
    <Dialog
      title="Add holiday"
      role="dialog"
      banded
      onClose={onClose}
      closeDisabled={add.isPending}
      icon={
        <span
          aria-hidden="true"
          className="bg-accent-tint text-accent border-accent/20 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
        >
          <CalendarIcon width={17} height={17} />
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
            {add.isPending ? 'Adding…' : 'Add holiday'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-3">
        <label className="text-text flex flex-col gap-1 text-[0.8rem] font-semibold">
          Date
          <input
            data-autofocus
            type="date"
            onClick={(event) => openPicker(event.currentTarget)}
            required
            value={date}
            disabled={add.isPending}
            aria-invalid={dateProblem ? true : undefined}
            onChange={(event) => setDate(event.target.value)}
            className={`${INPUT} ${dateProblem ? 'border-danger' : 'border-border-strong'}`}
          />
          {dateProblem && (
            <span role="alert" className="text-danger text-[0.74rem] font-medium">
              {dateProblem}
            </span>
          )}
        </label>
        <label className="text-text flex flex-col gap-1 text-[0.8rem] font-semibold">
          Holiday name
          <input
            maxLength={MAX_TEXT}
            type="text"
            required
            value={name}
            disabled={add.isPending}
            aria-invalid={nameProblem ? true : undefined}
            onChange={(event) => setName(event.target.value)}
            className={`${INPUT} ${nameProblem ? 'border-danger' : 'border-border-strong'}`}
          />
          {nameProblem && (
            <span role="alert" className="text-danger text-[0.74rem] font-medium">
              {nameProblem}
            </span>
          )}
        </label>
        <CheckField
          label="Email all staff"
          checked={notify}
          onChange={(next) => !add.isPending && setNotify(next)}
        />
      </form>
      {add.isError && <FormMessage tone="error">{toUserMessage(add.error)}</FormMessage>}
    </Dialog>,
    document.body,
  )
}
