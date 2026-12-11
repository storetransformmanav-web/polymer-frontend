import type { HrRoleSettings } from '../../../lib/api/endpoints.ts'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { CalendarIcon, ClockIcon, UsersIcon } from '../../../components/ui/icons.tsx'
import { useCardEdit } from '../hooks/useCardEdit.ts'
import { useSaveRoleSchedule } from '../hooks/useHrSettingsWrites.ts'
import { roleBody, roleChanges, roleDraft, roleErrors } from '../utils/draft.ts'
import { DASH, minutes, weekDays, withUnit, type WeekDay } from '../utils/format.ts'
import { EditControls, SettingInput } from './EditControls.tsx'
import { SaveSettingsDialog } from './SaveSettingsDialog.tsx'
import { CARD, CHIP, MUTED, Tile, TileValue } from './SettingsCard.tsx'

const TERM = 'text-hr-muted self-center'
const VALUE = 'text-text m-0 min-w-0 text-right font-semibold break-words'

const dayClass = (working: boolean) =>
  `relative rounded-[7px] border py-1.5 text-center text-[11px] font-semibold ${
    working
      ? 'bg-hr-accent border-hr-accent text-accent-contrast'
      : 'border-border-strong text-hr-muted border-dashed'
  }`

/** The week: shown as it is, or (while editing) each day a switch. */
function Week({ days, onToggle }: { days: WeekDay[]; onToggle?: (key: string) => void }) {
  if (days.length === 0) return null
  return (
    <ul className="m-0 grid list-none grid-cols-7 gap-1 p-0">
      {days.map((day) =>
        onToggle ? (
          <li key={day.key} className="flex">
            <button
              type="button"
              aria-pressed={day.working}
              title={`${day.label}: click to make it a ${day.working ? 'day off' : 'working day'}`}
              onClick={() => onToggle(day.key)}
              className={`${dayClass(day.working)} focus-visible:outline-accent w-full cursor-pointer focus-visible:outline-2 ${
                day.working ? '' : 'bg-transparent'
              }`}
            >
              {day.label}
            </button>
          </li>
        ) : (
          <li
            key={day.key}
            title={`${day.label}: ${day.working ? 'working day' : 'day off'}`}
            className={dayClass(day.working)}
          >
            {day.label}
            <span className="sr-only">{day.working ? ' working day' : ' day off'}</span>
          </li>
        ),
      )}
    </ul>
  )
}

/** One role's working week and hours, editable. */
export function RoleCard({ role }: { role: HrRoleSettings }) {
  const name = role.role_label || role.role
  const mutation = useSaveRoleSchedule(role.role)
  const edit = useCardEdit({
    toDraft: roleDraft,
    errorsOf: roleErrors,
    changesOf: roleChanges,
    save: async (draft, source: HrRoleSettings) =>
      (await mutation.mutateAsync(roleBody(draft, source))).message,
    saving: mutation.isPending,
  })
  const draft = edit.draft
  const days = draft?.days ?? weekDays(role.working_days ?? [], role.week_off_days ?? [])
  const daily =
    role.daily || (typeof role.daily_hours === 'number' ? `${role.daily_hours}h` : DASH)

  return (
    <>
      <article aria-label={name} className={`${CARD} flex flex-col overflow-clip`}>
        <header className="bg-page border-table-head flex flex-wrap items-center justify-between gap-2.5 border-b px-3.5 py-2">
          <span className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="bg-accent-tint text-hr-accent flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
            >
              <UsersIcon width={15} height={15} />
            </span>
            <h3
              className="text-text m-0 min-w-0 truncate text-[14px] font-bold"
              title={name}
            >
              {name}
            </h3>
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            {role.configured === false && (
              <span className="bg-warning-bg text-warning rounded-full px-[9px] py-[3px] text-[11px] font-semibold">
                Not configured
              </span>
            )}
            <span className={CHIP}>{withUnit(role.employees, 'employee')}</span>
            <EditControls
              name={name}
              editing={draft !== null}
              canSave={edit.changes.length > 0}
              onEdit={() => edit.start(role)}
              onSave={edit.review}
              onDiscard={edit.discard}
            />
          </span>
        </header>

        {/* A form, so Enter in a box saves; Escape discards. */}
        <form
          noValidate
          className="flex flex-col gap-3 p-3.5"
          onSubmit={(event) => {
            event.preventDefault()
            edit.review()
          }}
          onKeyDown={(event) => {
            if (draft && event.key === 'Escape') edit.discard()
          }}
        >
          {edit.saved && <FormMessage tone="success">{edit.saved}</FormMessage>}

          <Week
            days={days}
            onToggle={
              draft
                ? (key) =>
                    edit.change({
                      days: draft.days.map((day) =>
                        day.key === key ? { ...day, working: !day.working } : day,
                      ),
                    })
                : undefined
            }
          />

          <div className="grid grid-cols-2 gap-2">
            <Tile label="Daily hours" icon={<ClockIcon width={18} height={18} />}>
              {draft ? (
                <SettingInput
                  label={`Daily hours for ${name}`}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.25"
                  value={draft.dailyHours}
                  error={edit.errors.dailyHours}
                  onChange={(event) => edit.change({ dailyHours: event.target.value })}
                />
              ) : (
                <TileValue>{daily}</TileValue>
              )}
            </Tile>
            <Tile label="Weekly hours" icon={<CalendarIcon width={18} height={18} />}>
              {draft ? (
                <span className={`${MUTED} block pt-1`}>Updates after saving</span>
              ) : (
                <TileValue>{role.weekly || DASH}</TileValue>
              )}
            </Tile>
          </div>

          {!draft && (
            <dl className="border-border m-0 grid grid-cols-3 gap-2 border-t pt-3 text-[12px]">
              <div className="min-w-0">
                <dt className="text-hr-muted">Working days</dt>
                <dd className="text-text m-0 mt-0.5 font-semibold break-words">
                  {role.working_days_label || DASH}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-hr-muted">Shift start</dt>
                <dd className="text-text m-0 mt-0.5 font-semibold">
                  {role.shift_start || DASH}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-hr-muted">Late grace</dt>
                <dd className="text-text m-0 mt-0.5 font-semibold">
                  {minutes(role.late_grace_minutes)}
                </dd>
              </div>
            </dl>
          )}
          {draft && (
            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-[7px] text-[12px]">
              <dt className={TERM}>Shift start</dt>
              <dd className={VALUE}>
                {draft ? (
                  <SettingInput
                    label={`Shift start for ${name}`}
                    type="time"
                    value={draft.shiftStart}
                    onChange={(event) => edit.change({ shiftStart: event.target.value })}
                  />
                ) : (
                  role.shift_start || DASH
                )}
              </dd>
              <dt className={TERM}>{draft ? 'Late grace (min)' : 'Late grace'}</dt>
              <dd className={VALUE}>
                {draft ? (
                  <SettingInput
                    label={`Late grace in minutes for ${name}`}
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={draft.lateGrace}
                    error={edit.errors.lateGrace}
                    onChange={(event) => edit.change({ lateGrace: event.target.value })}
                  />
                ) : (
                  minutes(role.late_grace_minutes)
                )}
              </dd>
            </dl>
          )}
          {/* Lets Enter submit the form; the buttons people see are in the header. */}
          <button type="submit" tabIndex={-1} aria-hidden="true" className="hidden" />
        </form>
      </article>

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
    </>
  )
}
