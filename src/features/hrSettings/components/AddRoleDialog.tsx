import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { PlusIcon, SpinnerIcon, UserCogIcon } from '../../../components/ui/icons.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { MAX_TEXT } from '../../../lib/inputLimits.ts'
import { useCreateRole } from '../hooks/useHrSettingsWrites.ts'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const INPUT =
  'bg-bg text-text focus-visible:outline-accent h-10 w-full min-w-0 rounded-lg border px-2.5 text-[0.88rem] font-normal focus-visible:outline-2 disabled:opacity-60'
const FORM_ID = 'add-role-form'
const DESCRIPTION_MAX = 500
const LABEL = 'text-text flex flex-col gap-1 text-[0.8rem] font-semibold'

/** A suggestion for the key from the label: lower case words joined by underscores. */
const suggestKey = (label: string): string =>
  label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')

/**
 * A new role: its name (the key), the label people see and an optional description. The key follows
 * the label until it is typed in by hand. Only "Add role" sends `POST /roles`; a refusal (a name that
 * exists, a bad name…) shows the backend's message here and keeps what was typed. The role starts
 * with no access: its switches are set afterwards from a user's Permissions.
 */
export function AddRoleDialog({
  onAdded,
  onClose,
}: {
  /** The backend saved it: its message, if any, and the name that was sent. */
  onAdded: (message: string, name: string) => void
  onClose: () => void
}) {
  const create = useCreateRole()
  const [label, setLabel] = useState('')
  const [name, setName] = useState('')
  const [nameTyped, setNameTyped] = useState(false)
  const [description, setDescription] = useState('')
  const [checked, setChecked] = useState(false)

  const labelProblem = checked && !label.trim() ? 'Enter the role’s label.' : null
  const nameProblem = checked && !name.trim() ? 'Enter the role’s name.' : null

  function submit(event: FormEvent) {
    event.preventDefault()
    if (create.isPending) return
    setChecked(true)
    if (!label.trim() || !name.trim()) return
    const key = name.trim()
    create.mutate(
      {
        name: key,
        label: label.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
      },
      { onSuccess: (answer) => onAdded(answer.message, key) },
    )
  }

  return createPortal(
    <Dialog
      title="Add role"
      role="dialog"
      banded
      onClose={onClose}
      closeDisabled={create.isPending}
      icon={
        <span
          aria-hidden="true"
          className="bg-accent-tint text-accent border-accent/20 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
        >
          <UserCogIcon width={17} height={17} />
        </span>
      }
      footer={
        <>
          <button
            type="button"
            disabled={create.isPending}
            onClick={onClose}
            className={`${BUTTON} border-border-strong bg-bg text-text hover:border-accent`}
          >
            Cancel
          </button>
          <button
            type="submit"
            form={FORM_ID}
            disabled={create.isPending}
            className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
          >
            {create.isPending ? (
              <SpinnerIcon width={15} height={15} className="animate-spin" />
            ) : (
              <PlusIcon width={15} height={15} />
            )}
            {create.isPending ? 'Adding…' : 'Add role'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-3">
        <label className={LABEL}>
          Label
          <input
            data-autofocus
            type="text"
            maxLength={MAX_TEXT}
            required
            value={label}
            disabled={create.isPending}
            aria-invalid={labelProblem ? true : undefined}
            onChange={(event) => {
              setLabel(event.target.value)
              if (!nameTyped) setName(suggestKey(event.target.value))
            }}
            className={`${INPUT} ${labelProblem ? 'border-danger' : 'border-border-strong'}`}
          />
          <span className="text-text-muted text-[0.74rem] font-normal">
            The words people see, for example “Team Leader”.
          </span>
          {labelProblem && (
            <span role="alert" className="text-danger text-[0.74rem] font-medium">
              {labelProblem}
            </span>
          )}
        </label>
        <label className={LABEL}>
          Name
          <input
            type="text"
            maxLength={MAX_TEXT}
            required
            value={name}
            disabled={create.isPending}
            aria-invalid={nameProblem ? true : undefined}
            onChange={(event) => {
              setNameTyped(true)
              setName(event.target.value)
            }}
            className={`${INPUT} ${nameProblem ? 'border-danger' : 'border-border-strong'}`}
          />
          <span className="text-text-muted text-[0.74rem] font-normal">
            The role’s key, for example “team_leader”. It can’t be changed later.
          </span>
          {nameProblem && (
            <span role="alert" className="text-danger text-[0.74rem] font-medium">
              {nameProblem}
            </span>
          )}
        </label>
        <label className={LABEL}>
          Description (optional)
          <textarea
            rows={2}
            maxLength={DESCRIPTION_MAX}
            value={description}
            disabled={create.isPending}
            onChange={(event) => setDescription(event.target.value)}
            className="bg-bg text-text focus-visible:outline-accent border-border-strong rounded-lg border px-2.5 py-2 text-[0.88rem] font-normal focus-visible:outline-2"
          />
        </label>
        <p className="text-text-muted m-0 text-[0.78rem]">
          A new role starts with no access. Choose what it can do from a user’s
          Permissions in User Management.
        </p>
      </form>
      {create.isError && (
        <FormMessage tone="error">{toUserMessage(create.error)}</FormMessage>
      )}
    </Dialog>,
    document.body,
  )
}
