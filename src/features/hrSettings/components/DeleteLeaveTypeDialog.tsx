import { createPortal } from 'react-dom'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { SpinnerIcon, TrashIcon } from '../../../components/ui/icons.tsx'
import type { LeaveTypeSetting } from '../../../lib/api/leave.ts'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

/** "Delete this leave type?" Cancel is focused; only "Yes, delete" sends anything. */
export function DeleteLeaveTypeDialog({
  type,
  deleting,
  error,
  onConfirm,
  onCancel,
}: {
  type: LeaveTypeSetting
  deleting: boolean
  error: string | null
  onConfirm: () => void
  onCancel: () => void
}) {
  return createPortal(
    <Dialog
      title={`Delete “${type.name}”?`}
      banded
      heading="Delete leave type"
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
            onClick={onConfirm}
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
        Are you sure you want to delete this leave type?
      </p>
      <div className="border-danger bg-danger-bg/40 rounded-lg border-l-4 px-3 py-2.5">
        <p className="text-text m-0 text-[0.9rem] font-semibold [overflow-wrap:anywhere]">
          {type.name} ({type.code})
        </p>
        <p className="m-0 text-[0.8rem]">
          Only a leave type that was never used can be deleted. To stop using one, set its
          status to Inactive instead.
        </p>
      </div>
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>,
    document.body,
  )
}
