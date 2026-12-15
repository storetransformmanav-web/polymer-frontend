import { useMemo, useState } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
import {
  DETAIL_TD as TD,
  DETAIL_TH as TH,
  DetailSection,
} from '../../../components/ui/DetailSection.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { IconAction } from '../../../components/ui/IconAction.tsx'
import {
  CheckIcon,
  InfoIcon,
  ListChecksIcon,
  PencilIcon,
  SpinnerIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { StatusSelect } from '../../../components/ui/StatusSelect.tsx'
import type { BadgeTone } from '../../../components/ui/badgeTones.ts'
import type { UserDetail } from '../../../lib/api/endpoints.ts'
import type { AreaAccess, RoleFeature } from '../../../lib/api/rolePermissions.ts'
import {
  useRolePermissions,
  useSaveRolePermissions,
} from '../hooks/useRolePermissions.ts'
import { areaLabel } from '../utils/format.ts'

type Level = 'none' | 'view' | 'manage'

const levelOf = (access?: Partial<AreaAccess>): Level =>
  access?.manage ? 'manage' : access?.view ? 'view' : 'none'
/**
 * What a level sends for an area: Manage includes view and No access clears both — but only the
 * switches the area has (`levels`), so a view-only area sends just `view` and a manage-only one
 * just `manage`.
 */
const accessOf = (level: Level, levels: AreaAccess): Partial<AreaAccess> => ({
  ...(levels.view ? { view: level !== 'none' } : {}),
  ...(levels.manage ? { manage: level === 'manage' } : {}),
})

const LEVEL_WORDS: Record<Level, string> = {
  none: 'No access',
  view: 'Can view',
  manage: 'Can manage',
}

/** The pill's colour for each level: manage green, view blue, none grey. */
const LEVEL_TONES: Record<Level, BadgeTone> = {
  none: 'neutral',
  view: 'info',
  manage: 'success',
}

const BUTTON =
  'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 text-[0.85rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

const yesNoBadge = (value: boolean | undefined) =>
  value === undefined ? (
    <span className="text-text-muted">—</span>
  ) : (
    <Badge tone={value ? 'success' : 'neutral'}>{value ? 'Yes' : 'No'}</Badge>
  )

interface UserPermissionsCardProps {
  user: UserDetail
  /** The signed-in person is an administrator and this user is not: the card can be edited. */
  canEdit: boolean
}

/**
 * A user's Permissions card. To read it is the table of what the user may view and manage. For an
 * administrator looking at a non-administrator, a pencil edits **that user's role** — every user
 * with the role changes. Editing turns each area's Yes / No pair into one dropdown (No access / Can
 * view / Can manage — only what the area's `levels` offers; Manage includes view and no view means
 * no manage), grouped under the backend's headings (`GET /roles` `features`). Save first asks
 * "This changes access for all N users with the {role} role.", then sends one `PUT /roles/{role}`
 * with only the changed areas (never retried); the switches then show what the backend answers.
 * The switches are shown only when the role's `can_edit` is true.
 */
export function UserPermissionsCard({ user, canEdit }: UserPermissionsCardProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Record<string, Level>>({})
  const [asking, setAsking] = useState(false)
  // One Yes / No changed from the table (not the edit mode): the area and the level it becomes.
  const [quick, setQuick] = useState<{ area: string; level: Level } | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const catalog = useRolePermissions(editing || canEdit)
  const { save, isSaving, error, reset } = useSaveRolePermissions()

  const role = catalog.roles.find((item) => item.name === user.role) ?? null
  const roleEditable = role?.can_edit === true

  // The areas to edit: the backend's `features`, else the areas the user already has.
  // An area limited to certain roles (`only_roles`) is left out for any other role.
  const features: RoleFeature[] = useMemo(() => {
    if (catalog.features.length > 0) {
      return catalog.features.filter(
        (feature) =>
          !feature.onlyRoles || (role && feature.onlyRoles.includes(role.name)),
      )
    }
    return Object.keys(role?.access ?? user.permissions ?? {}).map((area) => ({
      area,
      label: '',
      group: '',
      levels: { view: true, manage: true },
      onlyRoles: null,
    }))
  }, [catalog.features, role, user.permissions])

  const current = (area: string): Level =>
    levelOf(role?.access[area] ?? user.permissions?.[area])
  const chosen = (area: string): Level => draft[area] ?? current(area)
  const changed = features.filter(
    (feature) => chosen(feature.area) !== current(feature.area),
  )

  // What the question lists and `confirm` sends: the one quick change, else every edited area.
  const pending = quick
    ? features
        .filter((feature) => feature.area === quick.area)
        .map((feature) => ({ feature, to: quick.level }))
    : changed.map((feature) => ({ feature, to: chosen(feature.area) }))

  const viewed = Object.entries(user.permissions ?? {}).sort(([a], [b]) =>
    a.localeCompare(b),
  )
  const nameOf = (feature: RoleFeature) => feature.label || areaLabel(feature.area)

  function start() {
    setSaved(null)
    reset()
    setDraft({})
    setEditing(true)
  }
  function stop() {
    setEditing(false)
    setAsking(false)
    setQuick(null)
    setDraft({})
    reset()
  }
  function closeQuestion() {
    setAsking(false)
    setQuick(null)
    reset()
  }

  async function confirm() {
    if (!role) return
    try {
      const answer = await save({
        role: role.name,
        permissions: Object.fromEntries(
          pending.map(({ feature, to }) => [feature.area, accessOf(to, feature.levels)]),
        ),
      })
      setAsking(false)
      setQuick(null)
      setEditing(false)
      setDraft({})
      setSaved(answer.message || 'The permissions were updated.')
    } catch {
      // Shown in the question as `error`; it stays open with the edit kept.
    }
  }

  const options = (feature: RoleFeature) =>
    (['none', 'view', 'manage'] as Level[])
      .filter((level) => level === 'none' || feature.levels[level])
      .map((level) => ({
        value: level,
        label: LEVEL_WORDS[level],
        tone: LEVEL_TONES[level],
      }))

  // The backend's headings, in the order the areas come.
  const groups: { group: string; items: RoleFeature[] }[] = []
  for (const feature of features) {
    const last = groups[groups.length - 1]
    if (last && last.group === feature.group) last.items.push(feature)
    else groups.push({ group: feature.group, items: [feature] })
  }

  /** A Yes / No in the read-only table: a dropdown for an administrator, a plain badge otherwise. */
  function accessCell(area: string, kind: 'view' | 'manage', value: boolean | undefined) {
    const feature = features.find((item) => item.area === area)
    if (!canEdit || !roleEditable || !feature || !feature.levels[kind]) {
      return yesNoBadge(value)
    }
    const level = current(area)
    const on = kind === 'view' ? level !== 'none' : level === 'manage'
    const next = (yes: boolean): Level =>
      kind === 'view'
        ? yes
          ? level === 'manage'
            ? 'manage'
            : 'view'
          : 'none'
        : yes
          ? 'manage'
          : level !== 'none' && feature.levels.view
            ? 'view'
            : 'none'
    const word = (yes: boolean) => (yes ? 'Yes' : 'No')
    const name = `${kind === 'view' ? 'Can view' : 'Can manage'} ${nameOf(feature)}`
    return (
      <StatusSelect
        title={name}
        label={`${name}: ${word(on)}`}
        menuLabel={name}
        widthClass="w-16"
        value={on ? 'yes' : 'no'}
        valueLabel={word(on)}
        valueTone={on ? 'success' : 'neutral'}
        options={[true, false].map((yes) => ({
          value: yes ? 'yes' : 'no',
          label: word(yes),
          tone: yes ? ('success' as const) : ('neutral' as const),
        }))}
        onChange={(picked) => {
          setSaved(null)
          reset()
          setQuick({ area, level: next(picked === 'yes') })
          setAsking(true)
        }}
      />
    )
  }

  const count = editing ? features.length : viewed.length
  const actions = !canEdit ? undefined : editing ? (
    <>
      <IconAction
        label="Save"
        accessibleLabel="Save permissions"
        icon={CheckIcon}
        tone="primary"
        disabled={changed.length === 0 || !roleEditable}
        onClick={() => setAsking(true)}
      />
      <IconAction
        label="Discard"
        accessibleLabel="Discard permissions"
        icon={XIcon}
        onClick={stop}
      />
    </>
  ) : (
    <IconAction
      label="Edit"
      accessibleLabel="Edit permissions"
      icon={PencilIcon}
      onClick={start}
    />
  )

  return (
    <>
      <DetailSection
        title="Permissions"
        count={count > 0 ? count : undefined}
        icon={ListChecksIcon}
        compact
        tinted
        actions={actions}
      >
        {saved && !editing && (
          <div className="mb-2">
            <FormMessage tone="success">{saved}</FormMessage>
          </div>
        )}
        {editing ? (
          catalog.isLoading ? (
            <p role="status" className="text-text-muted m-0 py-2 text-[0.85rem]">
              Loading permissions…
            </p>
          ) : catalog.error ? (
            <FormMessage tone="error">{catalog.error}</FormMessage>
          ) : !role ? (
            <p className="text-text-muted m-0 py-2 text-[0.85rem]">
              This role was not found, so its permissions can’t be edited.
            </p>
          ) : !roleEditable ? (
            <p className="text-text-muted m-0 py-2 text-[0.85rem]">
              The permissions of this role can’t be edited.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-text-muted m-0 flex items-start gap-2 text-[0.8rem]">
                <InfoIcon width={14} height={14} className="mt-0.5 shrink-0" />
                This changes access for all {role.users_count} users with the{' '}
                {role.label || role.name} role.
              </p>
              <div className="border-border-strong max-h-80 overflow-auto rounded-lg border">
                <table className="w-full min-w-[320px] border-collapse">
                  <thead className="sticky top-0 z-[1]">
                    <tr>
                      <th className={TH}>Area</th>
                      <th className={TH}>Access</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map(({ group, items }) => [
                      group ? (
                        <tr key={`group-${group}`} className="bg-accent-tint/40">
                          <td
                            colSpan={2}
                            className="text-text-muted px-3 py-1.5 text-[0.68rem] font-bold tracking-wide uppercase"
                          >
                            {group}
                          </td>
                        </tr>
                      ) : null,
                      ...items.map((feature) => (
                        <tr
                          key={feature.area}
                          className="border-border border-b last:border-b-0"
                        >
                          <td className={`${TD} font-semibold`}>{nameOf(feature)}</td>
                          <td className={TD}>
                            <StatusSelect
                              title={nameOf(feature)}
                              label={`Access to ${nameOf(feature)}: ${LEVEL_WORDS[chosen(feature.area)]}`}
                              menuLabel={`Access to ${nameOf(feature)}`}
                              widthClass="w-28"
                              value={chosen(feature.area)}
                              valueLabel={LEVEL_WORDS[chosen(feature.area)]}
                              valueTone={LEVEL_TONES[chosen(feature.area)]}
                              options={options(feature)}
                              onChange={(value) =>
                                setDraft((old) => ({
                                  ...old,
                                  [feature.area]: value as Level,
                                }))
                              }
                            />
                          </td>
                        </tr>
                      )),
                    ])}
                  </tbody>
                </table>
              </div>
            </div>
          )
        ) : viewed.length === 0 ? (
          <p className="text-text-muted m-0 flex items-center justify-center gap-2 py-2 text-[0.85rem]">
            <ListChecksIcon width={18} height={18} />
            No permissions listed for this user.
          </p>
        ) : (
          /* A plain table: the card around it already has the border. */
          <div className="border-border-strong max-h-80 overflow-auto rounded-lg border">
            <table className="w-full min-w-[320px] border-collapse">
              <thead className="sticky top-0 z-[1]">
                <tr>
                  <th className={TH}>Area</th>
                  <th className={TH}>Can view</th>
                  <th className={TH}>Can manage</th>
                </tr>
              </thead>
              <tbody>
                {viewed.map(([area, access]) => (
                  <tr
                    key={area}
                    className="border-border even:bg-surface border-b last:border-b-0"
                  >
                    <td className={`${TD} font-semibold`}>{areaLabel(area)}</td>
                    <td className={TD}>{accessCell(area, 'view', access.view)}</td>
                    <td className={TD}>{accessCell(area, 'manage', access.manage)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DetailSection>

      {asking && role && (
        <Dialog
          title={`Update the ${role.label || role.name} role?`}
          onClose={closeQuestion}
          closeDisabled={isSaving}
          icon={
            <span
              aria-hidden="true"
              className="bg-accent-tint text-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            >
              <InfoIcon width={20} height={20} />
            </span>
          }
          footer={
            <>
              <button
                type="button"
                data-autofocus
                disabled={isSaving}
                onClick={closeQuestion}
                className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
              >
                Cancel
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
                Yes, update
              </button>
            </>
          }
        >
          <p className="text-text m-0 text-[0.95rem] font-semibold">
            This changes access for all {role.users_count} users with the{' '}
            {role.label || role.name} role.
          </p>
          <div className="border-border-strong border-l-accent bg-accent-tint/40 flex max-h-56 min-w-0 flex-col gap-2 overflow-y-auto border border-l-4 p-3">
            {pending.map(({ feature, to }) => (
              <p
                key={feature.area}
                className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9rem]"
              >
                <span className="text-text font-semibold">{nameOf(feature)}</span>
                <span className="text-text-muted line-through">
                  {LEVEL_WORDS[current(feature.area)]}
                </span>
                <span aria-hidden="true" className="text-accent font-bold">
                  →
                </span>
                <strong className="text-text">{LEVEL_WORDS[to]}</strong>
              </p>
            ))}
          </div>
          {error && <FormMessage tone="error">{error}</FormMessage>}
        </Dialog>
      )}
    </>
  )
}
