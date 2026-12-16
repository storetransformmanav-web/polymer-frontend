import { createPortal } from 'react-dom'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { SpinnerIcon, TrashIcon } from '../../../components/ui/icons.tsx'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

/**
 * "Delete this role?" Cancel is focused; only "Yes, delete" sends `DELETE /roles/{name}`. Whether the
 * role may go (it has users, or the backend keeps it) is the backend's decision: its message shows
 * here and the question stays open.
 */
export function DeleteRoleDialog({
  name,
  roleKey,
  employees,
  deleting,
  error,
  onConfirm,
  onCancel,
}: {
  name: string
  roleKey: string
  /** How many people have the role, when the settings say. */
  employees: number | null
  deleting: boolean
  error: string | null
  onConfirm: () => void
  onCancel: () => void
}) {
  return createPortal(
    <Dialog
      title={`Delete “${name}”?`}
      banded
      heading="Delete role"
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
        Are you sure you want to delete this role?
      </p>
      <div className="border-danger bg-danger-bg/40 rounded-lg border-l-4 px-3 py-2.5">
        <p className="text-text m-0 text-[0.9rem] font-semibold [overflow-wrap:anywhere]">
          {name} ({roleKey})
        </p>
        <p className="m-0 text-[0.8rem]">
          This can’t be undone.
          {employees !== null && employees > 0
            ? ` ${employees} ${employees === 1 ? 'person has' : 'people have'} this role, and the backend may refuse until they are moved to another role.`
            : ''}
        </p>
      </div>
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>,
    document.body,
  )
}
