import type { InputHTMLAttributes } from 'react'
import { IconAction } from '../../../components/ui/IconAction.tsx'
import { CheckIcon, PencilIcon, XIcon } from '../../../components/ui/icons.tsx'
import { ROW_ACTION, ROW_ACTION_ICON } from '../../../components/ui/rowActions.ts'
import { openPicker } from '../utils/openPicker.ts'

/** A card's pencil, or — while it is edited — Save and Discard. */
export function EditControls({
  name,
  editing,
  canSave,
  onEdit,
  onSave,
  onDiscard,
}: {
  /** What is edited, for the buttons' names ("Office", "overtime rules"). */
  name: string
  editing: boolean
  canSave: boolean
  onEdit: () => void
  onSave: () => void
  onDiscard: () => void
}) {
  if (!editing) {
    return (
      <button
        type="button"
        aria-label={`Edit ${name}`}
        title="Edit"
        onClick={onEdit}
        className={ROW_ACTION}
      >
        <PencilIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
      </button>
    )
  }
  return (
    <span className="flex items-center gap-1.5">
      <IconAction
        label="Save"
        accessibleLabel={`Save ${name}`}
        icon={CheckIcon}
        tone="primary"
        disabled={!canSave}
        onClick={onSave}
      />
      <IconAction
        label="Discard"
        accessibleLabel={`Discard ${name}`}
        icon={XIcon}
        onClick={onDiscard}
      />
    </span>
  )
}

/**
 * A small text, number or time box with its problem under it. A click anywhere in a time or date
 * box opens its picker.
 */
export function SettingInput({
  label,
  error,
  className = '',
  ...input
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <input
        aria-label={label}
        aria-invalid={error ? true : undefined}
        className={`bg-bg text-text focus-visible:outline-accent h-8 w-full min-w-0 rounded-lg border px-2 text-[13px] focus-visible:outline-2 ${
          error ? 'border-danger' : 'border-border-strong'
        } ${className}`}
        {...input}
        onClick={(event) => {
          input.onClick?.(event)
          if (input.type === 'time' || input.type === 'date') {
            openPicker(event.currentTarget)
          }
        }}
      />
      {error && (
        <span role="alert" className="text-danger text-left text-[11px] font-medium">
          {error}
        </span>
      )}
    </span>
  )
}
