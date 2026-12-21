import { useMemo, useState } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
import {
  DETAIL_TD as TD,
  DETAIL_TH as TH,
} from '../../../components/ui/DetailSection.tsx'
import { SecurityCard } from './SecurityCard.tsx'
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
 * A user's Permissions card: one table of every area the backend lists (`GET /roles` `features`,
 * under its own headings), with a Can view and a Can manage column. For an administrator looking at
 * a non-administrator, every Yes / No the area offers (`levels`) is a dropdown that edits **that
 * user's role** — every user with the role changes (manage on turns view on, view off turns manage
 * off). Picked straight from the table it asks and saves that one area; with the pencil several can
 * be changed and saved together. Save first asks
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
    return Object.keys(role?.access ?? user.permissions ?? {})
      .sort((a, b) => a.localeCompare(b))
      .map((area) => ({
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

  // The backend's headings, in the order the areas come.
  const groups: { group: string; items: RoleFeature[] }[] = []
  for (const feature of features) {
    const last = groups[groups.length - 1]
    if (last && last.group === feature.group) last.items.push(feature)
    else groups.push({ group: feature.group, items: [feature] })
  }

  /**
   * One Yes / No of the table. Where the area offers that switch (`levels`) and the role can be
   * edited, it is a dropdown: in the edit mode it changes the draft, otherwise it asks at once and
   * saves that one area. Anything else is a plain badge, and a switch the area doesn't have is a dash.
   */
  function accessCell(feature: RoleFeature, kind: 'view' | 'manage') {
    const area = feature.area
    const stored = role?.access[area] ?? user.permissions?.[area]
    if (catalog.features.length > 0 && !feature.levels[kind]) {
      return <span className="text-text-muted">—</span>
    }
    if (!canEdit || !roleEditable) return yesNoBadge(stored?.[kind])
    const level = editing ? chosen(area) : current(area)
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
        widthClass="w-[4.5rem]"
        value={on ? 'yes' : 'no'}
        valueLabel={word(on)}
        valueTone={on ? 'success' : 'neutral'}
        options={[true, false].map((yes) => ({
          value: yes ? 'yes' : 'no',
          label: word(yes),
          tone: yes ? ('success' as const) : ('neutral' as const),
        }))}
        onChange={(picked) => {
          const to = next(picked === 'yes')
          if (editing) {
            setDraft((old) => ({ ...old, [area]: to }))
            return
          }
          setSaved(null)
          reset()
          setQuick({ area, level: to })
          setAsking(true)
        }}
      />
    )
  }

  const count = features.length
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
      <SecurityCard
        title="Permissions"
        count={count > 0 ? count : undefined}
        icon={ListChecksIcon}
        actions={actions}
        fill
      >
        {saved && !editing && (
          <div className="mb-2">
            <FormMessage tone="success">{saved}</FormMessage>
          </div>
        )}
        {editing && catalog.isLoading ? (
          <p role="status" className="text-text-muted m-0 py-2 text-[0.85rem]">
            Loading permissions…
          </p>
        ) : editing && catalog.error ? (
          <FormMessage tone="error">{catalog.error}</FormMessage>
        ) : editing && !role ? (
          <p className="text-text-muted m-0 py-2 text-[0.85rem]">
            This role was not found, so its permissions can’t be edited.
          </p>
        ) : editing && !roleEditable ? (
          <p className="text-text-muted m-0 py-2 text-[0.85rem]">
            The permissions of this role can’t be edited.
          </p>
        ) : features.length === 0 ? (
          <p className="text-text-muted m-0 flex items-center justify-center gap-2 py-2 text-[0.85rem]">
            <ListChecksIcon width={18} height={18} />
            No permissions listed for this user.
          </p>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            {canEdit && roleEditable && role && (
              <p className="text-text-muted m-0 flex items-start gap-2 text-[0.8rem]">
                <InfoIcon width={14} height={14} className="mt-0.5 shrink-0" />
                This changes access for all {role.users_count} users with the{' '}
                {role.label || role.name} role.
              </p>
            )}
            <div className="border-border-strong relative min-h-0 flex-1 overflow-auto rounded-lg border max-lg:max-h-[30rem]">
              <table className="w-full min-w-[360px] table-fixed border-collapse">
                <colgroup>
                  <col />
                  <col className="w-32" />
                  <col className="w-32" />
                </colgroup>
                <thead className="sticky top-0 z-[1]">
                  <tr>
                    <th className={TH}>Area</th>
                    <th className={`${TH} text-center`}>Can view</th>
                    <th className={`${TH} text-center`}>Can manage</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map(({ group, items }) => [
                    group ? (
                      <tr key={`group-${group}`} className="bg-accent-tint/40">
                        <td
                          colSpan={3}
                          className="text-text-muted border-border border-b px-3.5 py-1.5 text-[0.68rem] font-bold tracking-wide uppercase"
                        >
                          {group}
                        </td>
                      </tr>
                    ) : null,
                    ...items.map((feature) => (
                      <tr
                        key={feature.area}
                        className={`border-border hover:bg-accent-tint/30 border-b last:border-b-0 ${
                          editing && chosen(feature.area) !== current(feature.area)
                            ? 'bg-accent-tint/40'
                            : ''
                        }`}
                      >
                        <td
                          className={`${TD} truncate font-semibold`}
                          title={nameOf(feature)}
                        >
                          {nameOf(feature)}
                        </td>
                        <td className={`${TD} text-center`}>
                          <div className="flex justify-center">
                            {accessCell(feature, 'view')}
                          </div>
                        </td>
                        <td className={`${TD} text-center`}>
                          <div className="flex justify-center">
                            {accessCell(feature, 'manage')}
                          </div>
                        </td>
                      </tr>
                    )),
                  ])}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </SecurityCard>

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
