import { useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckField } from '../../../components/ui/CheckField.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { SpinnerIcon, TrashIcon } from '../../../components/ui/icons.tsx'
import type { HrHoliday } from '../../../lib/api/endpoints.ts'
import { holidayDate } from '../utils/format.ts'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

/** "Delete this holiday?" Cancel is focused; only "Yes, delete" sends anything. */
export function DeleteHolidayDialog({
  holiday,
  deleting,
  error,
  onConfirm,
  onCancel,
}: {
  holiday: HrHoliday
  deleting: boolean
  error: string | null
  onConfirm: (notifyStaff: boolean) => void
  onCancel: () => void
}) {
  const [notify, setNotify] = useState(true)
  return createPortal(
    <Dialog
      title={`Delete “${holiday.name}”?`}
      banded
      heading="Delete holiday"
      subtitle="HRMS settings"
      onClose={onCancel}
      closeDisabled={deleting}
      icon={
        <span
          aria-hidden="true"
          className="bg-danger-bg text-danger flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
        >
          <TrashIcon width={17} height={17} />
        </span>
      }
      footer={
        <>
          <button
            type="button"
            data-autofocus
            disabled={deleting}
            onClick={onCancel}
            className={`${BUTTON} border-border-strong bg-bg text-text hover:border-accent`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => onConfirm(notify)}
            className={`${BUTTON} bg-danger text-accent-contrast border-transparent hover:opacity-90`}
          >
            {deleting ? (
              <SpinnerIcon width={15} height={15} className="animate-spin" />
            ) : (
              <TrashIcon width={15} height={15} />
            )}
            {deleting ? 'Deleting…' : 'Yes, delete'}
          </button>
        </>
      }
    >
      <p className="text-text m-0 text-[0.9rem] font-semibold">
        Are you sure you want to delete this holiday?
      </p>
      <div className="border-danger bg-danger-bg/40 rounded-lg border-l-4 px-3 py-2.5">
        <p className="text-text m-0 text-[0.9rem] font-semibold [overflow-wrap:anywhere]">
          {holiday.name}
        </p>
        <p className="m-0 text-[0.8rem]">
          {[holiday.weekday, holidayDate(holiday.date)].filter(Boolean).join(', ')}
        </p>
      </div>
      <CheckField
        label="Email all staff"
        checked={notify}
        onChange={(next) => !deleting && setNotify(next)}
      />
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>,
    document.body,
  )
}
