import { useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronRightIcon,
  PlusIcon,
  SpinnerIcon,
  UserCogIcon,
} from '../../../components/ui/icons.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { MAX_TEXT } from '../../../lib/inputLimits.ts'
import { useCreateRole } from '../hooks/useHrSettingsWrites.ts'
import { useRoleCatalog } from '../hooks/useRoleCatalog.ts'
import { accessOf, featuresFor, type Level } from '../utils/permissions.ts'
import { RolePermissionsTable } from './RolePermissionsTable.tsx'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const GHOST = `${BUTTON} border-border-strong bg-bg text-text hover:border-accent`
const SOLID = `${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`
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

/** The two steps' header: small numbered circles joined by a line, a tick once a step is done. */
function Steps({ step }: { step: 1 | 2 }) {
  const item = (n: 1 | 2, text: string) => {
    const done = step > n
    const on = step === n
    return (
      <li
        className="flex items-center gap-2 text-[0.8rem] font-semibold"
        aria-current={on ? 'step' : undefined}
      >
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-full border text-[0.75rem] ${
            done || on
              ? 'bg-accent text-accent-contrast border-transparent'
              : 'border-border-strong text-text-muted'
          }`}
        >
          {done ? <CheckIcon width={12} height={12} /> : n}
        </span>
        <span className={on || done ? 'text-text' : 'text-text-muted'}>{text}</span>
      </li>
    )
  }
  return (
    <ol className="m-0 flex list-none items-center gap-3 p-0">
      {item(1, 'Role details')}
      <span aria-hidden="true" className="bg-border-strong h-px w-8" />
      {item(2, 'Permissions')}
    </ol>
  )
}

/**
 * A new role in two steps. **1 Role details**: the label people see, the name (the key, which follows
 * the label until typed in by hand) and an optional description. **2 Permissions**: what the role may
 * do, in the same grid as a user's Security & Access → Permissions (the backend's areas from
 * `GET /roles`); everything starts as No access. Only "Add role" sends one `POST /roles` with the
 * details and the areas that were given access. A refusal (a name that exists, a bad name…) shows the
 * backend's message and keeps everything typed. Never retried.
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
  const [step, setStep] = useState<1 | 2>(1)
  const [label, setLabel] = useState('')
  const [name, setName] = useState('')
  const [nameTyped, setNameTyped] = useState(false)
  const [description, setDescription] = useState('')
  const [checked, setChecked] = useState(false)
  const [levels, setLevels] = useState<Record<string, Level>>({})

  const catalog = useRoleCatalog(step === 2, 60_000)
  const key = name.trim()
  const features = useMemo(
    () => featuresFor(catalog.features, key),
    [catalog.features, key],
  )

  const labelProblem = checked && !label.trim() ? 'Enter the role’s label.' : null
  const nameProblem = checked && !key ? 'Enter the role’s name.' : null

  function next(event: FormEvent) {
    event.preventDefault()
    setChecked(true)
    if (!label.trim() || !key) return
    create.reset()
    setStep(2)
  }

  function submit() {
    if (create.isPending) return
    const permissions = Object.fromEntries(
      features.flatMap((feature) => {
        const level = levels[feature.area] ?? 'none'
        return level === 'none' ? [] : [[feature.area, accessOf(level)]]
      }),
    )
    create.mutate(
      {
        name: key,
        label: label.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(Object.keys(permissions).length > 0 ? { permissions } : {}),
      },
      { onSuccess: (answer) => onAdded(answer.message, key) },
    )
  }

  const given = features.filter((feature) => (levels[feature.area] ?? 'none') !== 'none')

  return createPortal(
    <Dialog
      title={step === 1 ? 'Add role' : `Permissions for ${label.trim() || key}`}
      role="dialog"
      wide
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
        step === 1 ? (
          <>
            <button type="button" onClick={onClose} className={GHOST}>
              Cancel
            </button>
            <button type="submit" form={FORM_ID} className={SOLID}>
              Next
              <ChevronRightIcon width={15} height={15} />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={create.isPending}
              onClick={() => {
                create.reset()
                setStep(1)
              }}
              className={GHOST}
            >
              <ArrowLeftIcon width={15} height={15} />
              Back
            </button>
            <button
              type="button"
              disabled={create.isPending || catalog.isLoading}
              onClick={submit}
              className={SOLID}
            >
              {create.isPending ? (
                <SpinnerIcon width={15} height={15} className="animate-spin" />
              ) : (
                <PlusIcon width={15} height={15} />
              )}
              {create.isPending ? 'Adding…' : 'Add role'}
            </button>
          </>
        )
      }
    >
      <Steps step={step} />
      {step === 1 ? (
        <form id={FORM_ID} noValidate onSubmit={next} className="flex flex-col gap-3">
          <label className={LABEL}>
            Label
            <input
              data-autofocus
              type="text"
              maxLength={MAX_TEXT}
              required
              value={label}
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
              onChange={(event) => setDescription(event.target.value)}
              className="bg-bg text-text focus-visible:outline-accent border-border-strong rounded-lg border px-2.5 py-2 text-[0.88rem] font-normal focus-visible:outline-2"
            />
          </label>
        </form>
      ) : catalog.isLoading ? (
        <p role="status" className="text-text-muted m-0 py-2 text-[0.85rem]">
          Loading permissions…
        </p>
      ) : catalog.error ? (
        <div className="flex flex-wrap items-center gap-3">
          <FormMessage tone="error">{catalog.error}</FormMessage>
          <button type="button" onClick={catalog.retry} className={GHOST}>
            Try again
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-text-muted m-0 text-[0.8rem]">
            Choose what this role can do. Everything starts as No access.{' '}
            {given.length > 0
              ? `${given.length} area${given.length === 1 ? '' : 's'} given.`
              : ''}
          </p>
          <RolePermissionsTable
            features={features}
            value={levels}
            disabled={create.isPending}
            onChange={(area, level) => {
              create.reset()
              setLevels((old) => ({ ...old, [area]: level }))
            }}
          />
        </div>
      )}
      {create.isError && (
        <FormMessage tone="error">{toUserMessage(create.error)}</FormMessage>
      )}
    </Dialog>,
    document.body,
  )
}
