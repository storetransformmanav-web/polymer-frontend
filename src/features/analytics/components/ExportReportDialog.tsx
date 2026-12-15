import { Dialog } from '../../../components/ui/Dialog.tsx'

const BUTTON =
  'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 text-[0.85rem] font-semibold transition-colors'

/** Asked before the report leaves the CRM as a file on this computer. */
export function ExportReportDialog({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Dialog
      title="Export the sales report?"
      onClose={onCancel}
      footer={
        <>
          <button
            type="button"
            data-autofocus
            onClick={onCancel}
            className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
          >
            Yes, export
          </button>
        </>
      }
    >
      <p>
        You get an Excel file with a summary, the sales date by date and a tab for each
        product list.
      </p>
      <p>
        It holds the business&rsquo;s sales and revenue figures. Keep the file somewhere
        safe and share it only with people allowed to see them.
      </p>
    </Dialog>
  )
}
