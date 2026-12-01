import { useState, type ReactNode } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  ClockIcon,
  PencilIcon,
  StopwatchIcon,
  UserCogIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import { ROW_ACTION, ROW_ACTION_ICON } from '../../../components/ui/rowActions.ts'
import type { HrRoleSettings } from '../../../lib/api/endpoints.ts'
import { useCardEdit } from '../hooks/useCardEdit.ts'
import { useSaveRoleSchedule } from '../hooks/useHrSettingsWrites.ts'
import { roleBody, roleChanges, roleDraft, roleErrors } from '../utils/draft.ts'
import { DASH, minutes } from '../utils/format.ts'
import { RoleEditDialog } from './RoleEditDialog.tsx'
import { SaveSettingsDialog } from './SaveSettingsDialog.tsx'
import { CARD, CardHeader, MUTED } from './SettingsCard.tsx'

const TH = 'bg-table-head/60 px-3 py-2.5 text-[12.5px] font-bold whitespace-nowrap'
const TD = 'text-text px-3 py-1.5 text-center'

// The tiles take these colours in turn, by their place in the list (no role names are matched).
const TONES = [
  'bg-warning-bg text-warning',
  'bg-info-bg text-info',
  'bg-accent-tint text-hr-accent',
  'bg-violet-bg text-violet',
]

function ValuePill({ children, tint = false }: { children: ReactNode; tint?: boolean }) {
  return (
    <span
      className={`text-text inline-flex min-w-[5.5rem] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium whitespace-nowrap ${tint ? 'bg-accent-tint' : 'bg-hr-soft'}`}
    >
      {children}
    </span>
  )
}

/** Every role with its working week and hours; the pencil opens the role's schedule. */
export function RolesCard({ roles }: { roles: HrRoleSettings[] }) {
  /** The backend's message after a save. */
  const [saved, setSaved] = useState<string | null>(null)

  return (
    <section aria-label="Roles and working hours" className={`${CARD} overflow-clip`}>
      <div className="p-4">
        <CardHeader icon={UsersIcon} title="Roles & Working Hours" />
      </div>
      {saved && (
        <div className="px-4 pb-3">
          <FormMessage tone="success">{saved}</FormMessage>
        </div>
      )}
      {roles.length === 0 ? (
        <p className={`${MUTED} border-border m-0 border-t px-4 py-10 text-center`}>
          No roles to show.
        </p>
      ) : (
        <div className="relative overflow-x-auto px-3 pb-2">
          <table className="w-full min-w-[46rem] border-collapse">
            <thead className="text-text">
              <tr>
                <th scope="col" className={`${TH} rounded-l-lg text-left`}>
                  Role
                </th>
                <th scope="col" className={TH}>
                  Employees
                </th>
                <th scope="col" className={TH}>
                  Working Days
                </th>
                <th scope="col" className={TH}>
                  Daily Hours
                </th>
                <th scope="col" className={TH}>
                  Weekly Hours
                </th>
                <th scope="col" className={TH}>
                  Late Grace
                </th>
                <th scope="col" className={`${TH} rounded-r-lg`}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {roles.map((role, index) => (
                <RoleRow
                  key={role.role}
                  role={role}
                  tone={TONES[index % TONES.length]}
                  onEdit={() => setSaved(null)}
                  onSaved={setSaved}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function RoleRow({
  role,
  tone,
  onEdit,
  onSaved,
}: {
  role: HrRoleSettings
  tone: string
  onEdit: () => void
  onSaved: (message: string) => void
}) {
  const name = role.role_label || role.role
  const mutation = useSaveRoleSchedule(role.role)
  const edit = useCardEdit({
    toDraft: roleDraft,
    errorsOf: roleErrors,
    changesOf: roleChanges,
    save: async (draft, source: HrRoleSettings) => {
      const answer = await mutation.mutateAsync(roleBody(draft, source))
      onSaved(answer.message?.trim() || 'Saved.')
      return answer.message
    },
    saving: mutation.isPending,
  })
  const daily =
    role.daily || (typeof role.daily_hours === 'number' ? `${role.daily_hours}h` : DASH)

  return (
    <tr className="border-border hover:bg-accent-tint/60 border-b last:border-b-0">
      <th scope="row" className="text-text px-3 py-1.5 text-left font-bold">
        <span className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tone}`}
          >
            <UserCogIcon width={17} height={17} />
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] break-words">{name}</span>
            {role.configured === false && (
              <span className="text-warning block text-[11px] font-semibold">
                Not configured
              </span>
            )}
          </span>
        </span>
      </th>
      <td className={TD}>
        <span className="bg-accent-tint text-hr-accent inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold">
          <UsersIcon width={15} height={15} />
          {role.employees ?? DASH}
        </span>
      </td>
      <td className={TD}>
        <ValuePill tint>{role.working_days_label || DASH}</ValuePill>
      </td>
      <td className={TD}>
        <ValuePill>
          <ClockIcon width={14} height={14} />
          {daily}
        </ValuePill>
      </td>
      <td className={TD}>
        <ValuePill>{role.weekly || DASH}</ValuePill>
      </td>
      <td className={TD}>
        <ValuePill>
          <StopwatchIcon width={14} height={14} />
          {minutes(role.late_grace_minutes)}
        </ValuePill>
      </td>
      <td className={TD}>
        <button
          type="button"
          aria-label={`Edit ${name}`}
          title="Edit"
          onClick={() => {
            onEdit()
            edit.start(role)
          }}
          className={ROW_ACTION}
        >
          <PencilIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
        </button>

        {edit.draft && !edit.confirming && (
          <RoleEditDialog
            name={name}
            draft={edit.draft}
            errors={edit.errors}
            canSave={edit.changes.length > 0}
            onChange={edit.change}
            onReview={edit.review}
            onClose={edit.discard}
          />
        )}
        {edit.confirming && (
          <SaveSettingsDialog
            name={name}
            changes={edit.changes}
            saving={edit.saving}
            error={edit.failure}
            onConfirm={() => void edit.confirm()}
            onCancel={edit.cancelConfirm}
          />
        )}
      </td>
    </tr>
  )
}
