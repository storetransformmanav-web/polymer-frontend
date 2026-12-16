import { Dialog } from '../../../components/ui/Dialog.tsx'
import { DownloadIcon } from '../../../components/ui/icons.tsx'

const BUTTON =
  'cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors'

/** Asks before the pay file leaves the CRM. */
export function DownloadPayDialog({
  who,
  periodLabel,
  onClose,
  onConfirm,
}: {
  /** "2 selected employees", a name, or everyone matching the filters. */
  who: string
  periodLabel: string
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog
      title="Download the pay file?"
      banded
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <DownloadIcon width={18} height={18} />
        </span>
      }
      subtitle={periodLabel}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
          >
            Yes, download
          </button>
        </>
      }
    >
      <p className="m-0">A CSV file of the pay for {who}.</p>
    </Dialog>
  )
}
