import { useId, type MouseEvent } from 'react'
import { useManagerOptions } from '../hooks/useManagerOptions.ts'
import {
  DATE_FIELDS,
  FIELD_LABELS,
  type ProfileDraft,
  type ProfileErrors,
  type ProfileField,
} from '../utils/profileDraft.ts'
import {
  UK_INPUT_MODE,
  UK_LIMITS,
  UK_PLACEHOLDERS,
  filterUkInput,
} from '../../../lib/ukValidation.ts'

const INPUT =
  'bg-bg text-text focus:border-accent focus:outline-accent-tint aria-[invalid=true]:border-danger h-8 w-full min-w-0 rounded-lg border px-2 text-[0.82rem] font-medium outline-none focus:outline-2'

/** What the edit mode hands to every box. */
export interface ProfileEditor {
  draft: ProfileDraft
  errors: ProfileErrors
  onChange: (field: ProfileField, value: string) => void
  /** The user being edited (never offered as their own manager). */
  userId: string
}

function openCalendar(event: MouseEvent<HTMLInputElement>) {
  try {
    event.currentTarget.showPicker()
  } catch {
    // No picker here: the box still works by typing.
  }
}

/** One field of the profile while it is being edited; a changed box has an accent border. */
export function UserProfileInput({
  field,
  editor,
}: {
  field: ProfileField
  editor: ProfileEditor
}) {
  const errorId = useId()
  const { draft, errors, onChange } = editor
  const value = draft.values[field]
  const changed = value.trim() !== draft.base[field].trim()
  const error = errors[field]
  const className = `${INPUT} ${changed ? 'border-accent' : 'border-border'}`
  const type = DATE_FIELDS.has(field)
    ? 'date'
    : field === 'shift_start'
      ? 'time'
      : field === 'email'
        ? 'email'
        : 'text'

  return (
    <span className="flex min-w-0 flex-col gap-1">
      {field === 'manager_user_id' ? (
        <ManagerSelect editor={editor} className={className} />
      ) : (
        <input
          type={type}
          aria-label={FIELD_LABELS[field]}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          autoComplete="off"
          spellCheck={false}
          inputMode={UK_INPUT_MODE[field]}
          placeholder={UK_PLACEHOLDERS[field]}
          maxLength={UK_LIMITS[field]}
          value={value}
          onClick={type === 'date' || type === 'time' ? openCalendar : undefined}
          onChange={(event) =>
            onChange(
              field,
              DATE_FIELDS.has(field) || field === 'shift_start'
                ? event.target.value
                : filterUkInput(field, event.target.value),
            )
          }
          className={className}
        />
      )}
      {error && (
        <span id={errorId} role="alert" className="text-danger text-[0.74rem]">
          {error}
        </span>
      )}
    </span>
  )
}

function ManagerSelect({
  editor,
  className,
}: {
  editor: ProfileEditor
  className: string
}) {
  const { managers } = useManagerOptions(true)
  const { draft, onChange, userId } = editor
  const current = draft.base.manager_user_id
  const options = managers.filter((person) => person.id !== userId)
  // The saved manager stays on offer even when the people list doesn't name them (yet).
  if (current && !options.some((person) => person.id === current)) {
    options.unshift({ id: current, label: draft.baseManagerName || current })
  }

  return (
    <select
      aria-label={FIELD_LABELS.manager_user_id}
      value={draft.values.manager_user_id}
      onChange={(event) => onChange('manager_user_id', event.target.value)}
      className={`${className} cursor-pointer`}
    >
      <option value="">No manager</option>
      {options.map((person) => (
        <option key={person.id} value={person.id}>
          {person.label}
        </option>
      ))}
    </select>
  )
}
