import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { InfoIcon, ShieldCheckIcon, SpinnerIcon } from '../../../components/ui/icons.tsx'
import { useRoleCatalog, useSaveRoleAreas } from '../hooks/useRoleCatalog.ts'
import {
  LEVEL_WORDS,
  accessOf,
  areaName,
  featuresFor,
  levelOf,
  type Level,
} from '../utils/permissions.ts'
import { RolePermissionsTable } from './RolePermissionsTable.tsx'

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

/**
 * One role's permissions from HRMS → Settings, for administrators. It starts on what `GET /roles`
 * says the role has; a change only moves the dropdown. Save asks first ("This changes access for all
 * N users…", each `old → new`), then sends one `PATCH /roles/{name}/permissions/{area}` per changed
 * area (never retried). A refusal shows the backend's message and the window stays open. A role the
 * backend says is not editable (`can_edit: false`) is shown read-only.
 */
export function RolePermissionsDialog({
  roleKey,
  label,
  onClose,
  onSaved,
}: {
  roleKey: string
  label: string
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const catalog = useRoleCatalog(true)
  const { save, isSaving, error, reset } = useSaveRoleAreas()
  const [draft, setDraft] = useState<Record<string, Level>>({})
  const [asking, setAsking] = useState(false)

  const role = catalog.roles.find((item) => item.name === roleKey) ?? null
  const editable = role?.can_edit === true
  const features = useMemo(
    () => featuresFor(catalog.features, roleKey),
    [catalog.features, roleKey],
  )
  const current = (area: string): Level => levelOf(role?.access[area])
  const chosen = (area: string): Level => draft[area] ?? current(area)
  const changed = features.filter(
    (feature) => chosen(feature.area) !== current(feature.area),
  )
  const value = Object.fromEntries(features.map((f) => [f.area, chosen(f.area)]))

  async function confirm() {
    try {
      const answer = await save({
        role: roleKey,
        areas: changed.map((feature) => ({
          area: feature.area,
          access: accessOf(chosen(feature.area)),
        })),
      })
      onSaved(answer.message || 'The permissions were updated.')
    } catch {
      // Shown below as `error`; the question stays open with the edit kept.
    }
  }

  const shownLabel = role?.label || label

  return createPortal(
    <Dialog
      title={asking ? `Update the ${shownLabel} role?` : `${shownLabel} permissions`}
      role="dialog"
      wide
      banded
      onClose={onClose}
      closeDisabled={isSaving}
      icon={
        <span
          aria-hidden="true"
          className="bg-accent-tint text-accent border-accent/20 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
        >
          <ShieldCheckIcon width={17} height={17} />
        </span>
      }
      footer={
        asking ? (
          <>
            <button
              type="button"
              data-autofocus
              disabled={isSaving}
              onClick={() => {
                reset()
                setAsking(false)
              }}
              className={`${BUTTON} border-border-strong bg-bg text-text hover:border-accent`}
            >
              Back
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void confirm()}
              className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
            >
              {isSaving && (
                <SpinnerIcon width={14} height={14} className="animate-spin" />
              )}
              {isSaving ? 'Updating…' : 'Yes, update'}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onClose}
              className={`${BUTTON} border-border-strong bg-bg text-text hover:border-accent`}
            >
              {editable ? 'Cancel' : 'Close'}
            </button>
            {editable && (
              <button
                type="button"
                disabled={changed.length === 0}
                onClick={() => {
                  reset()
                  setAsking(true)
                }}
                className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
              >
                Save permissions
              </button>
            )}
          </>
        )
      }
    >
      {catalog.isLoading ? (
        <p role="status" className="text-text-muted m-0 py-2 text-[0.85rem]">
          Loading permissions…
        </p>
      ) : catalog.error ? (
        <FormMessage tone="error">{catalog.error}</FormMessage>
      ) : !role ? (
        <p className="text-text-muted m-0 py-2 text-[0.85rem]">
          This role was not found, so its permissions can’t be shown.
        </p>
      ) : asking ? (
        <>
          <p className="text-text m-0 text-[0.95rem] font-semibold">
            This changes access for all {role.users_count} users with the {shownLabel}{' '}
            role.
          </p>
          <div className="border-border-strong border-l-accent bg-accent-tint/40 flex max-h-56 min-w-0 flex-col gap-2 overflow-y-auto border border-l-4 p-3">
            {changed.map((feature) => (
              <p
                key={feature.area}
                className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9rem]"
              >
                <span className="text-text font-semibold">{areaName(feature)}</span>
                <span className="text-text-muted line-through">
                  {LEVEL_WORDS[current(feature.area)]}
                </span>
                <span aria-hidden="true" className="text-accent font-bold">
                  →
                </span>
                <strong className="text-text">{LEVEL_WORDS[chosen(feature.area)]}</strong>
              </p>
            ))}
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-text-muted m-0 flex items-start gap-2 text-[0.8rem]">
            <InfoIcon width={14} height={14} className="mt-0.5 shrink-0" />
            {editable
              ? `This changes access for all ${role.users_count} users with the ${shownLabel} role.`
              : 'The permissions of this role can’t be edited.'}
          </p>
          <RolePermissionsTable
            features={features}
            value={value}
            disabled={!editable}
            onChange={(area, level) => {
              reset()
              setDraft((old) => ({ ...old, [area]: level }))
            }}
          />
        </div>
      )}
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>,
    document.body,
  )
}
