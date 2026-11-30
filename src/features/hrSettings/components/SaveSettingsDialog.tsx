import { createPortal } from 'react-dom'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { CheckIcon, PencilIcon, SpinnerIcon } from '../../../components/ui/icons.tsx'
import type { SettingChange } from '../utils/draft.ts'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

/**
 * "Are you sure you want to update this?" with every change, old → new. Cancel is focused; only
 * "Yes, update" sends. It is drawn on the page itself: the settings column is a query container,
 * which would otherwise hold a fixed window inside it.
 */
export function SaveSettingsDialog({
  name,
  changes,
  saving,
  error,
  onConfirm,
  onCancel,
}: {
  /** What is being updated: a role's name, or "Overtime rules". */
  name: string
  changes: SettingChange[]
  saving: boolean
  error: string | null
  onConfirm: () => void
  onCancel: () => void
}) {
  return createPortal(
    <Dialog
      title={`Update ${name}?`}
      banded
      subtitle="HRMS settings"
      onClose={onCancel}
      closeDisabled={saving}
      icon={
        <span
          aria-hidden="true"
          className="bg-accent-tint text-accent border-accent/20 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
        >
          <PencilIcon width={17} height={17} />
        </span>
      }
      footer={
        <>
          <button
            type="button"
            data-autofocus
            disabled={saving}
            onClick={onCancel}
            className={`${BUTTON} border-border-strong bg-bg text-text hover:border-accent`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onConfirm}
            className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
          >
            {saving ? (
              <SpinnerIcon width={15} height={15} className="animate-spin" />
            ) : (
              <CheckIcon width={15} height={15} />
            )}
            {saving ? 'Saving…' : 'Yes, update'}
          </button>
        </>
      }
    >
      <p className="text-text m-0 text-[0.9rem] font-semibold">
        Are you sure you want to update this?
      </p>
      <dl className="border-border bg-accent-tint/40 m-0 flex flex-col gap-2.5 rounded-xl border px-3 py-2.5">
        {changes.map((change) => (
          <div key={change.label}>
            <dt className="text-text text-[0.74rem] font-semibold tracking-wide uppercase">
              {change.label}
            </dt>
            <dd className="m-0 mt-1 flex flex-wrap items-center gap-2 text-[0.88rem]">
              <span className="bg-border/60 text-text rounded-md px-2.5 py-0.5">
                {change.from}
              </span>
              <span aria-hidden="true" className="text-accent font-bold">
                →
              </span>
              <strong className="bg-accent-tint text-accent border-accent/30 rounded-md border px-2.5 py-0.5">
                {change.to}
              </strong>
            </dd>
          </div>
        ))}
      </dl>
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>,
    document.body,
  )
}
