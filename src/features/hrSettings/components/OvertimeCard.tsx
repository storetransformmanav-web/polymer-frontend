import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { ClockIcon, InfoIcon } from '../../../components/ui/icons.tsx'
import type { HrGeneralSettings } from '../../../lib/api/endpoints.ts'
import { useCardEdit } from '../hooks/useCardEdit.ts'
import { useSaveHrGeneral } from '../hooks/useHrSettingsWrites.ts'
import {
  generalBody,
  generalChanges,
  generalDraft,
  generalErrors,
} from '../utils/draft.ts'
import { minutes, updatedLine } from '../utils/format.ts'
import { EditControls, SettingInput } from './EditControls.tsx'
import { SaveSettingsDialog } from './SaveSettingsDialog.tsx'
import { CARD, CARD_TITLE, MUTED, Tile, TileValue } from './SettingsCard.tsx'

/** The overtime and short-hours grace, editable. */
export function OvertimeCard({
  general,
}: {
  general: HrGeneralSettings | null | undefined
}) {
  const mutation = useSaveHrGeneral()
  const edit = useCardEdit({
    toDraft: generalDraft,
    errorsOf: generalErrors,
    changesOf: generalChanges,
    save: async (draft) => (await mutation.mutateAsync(generalBody(draft))).message,
    saving: mutation.isPending,
  })
  const draft = edit.draft
  const updated = updatedLine(general?.updated_at, general?.updated_by)

  const fields = [
    {
      key: 'overtimeGrace',
      label: 'Overtime grace',
      value: general?.overtime_grace_minutes,
    },
    {
      key: 'shortGrace',
      label: 'Short hours grace',
      value: general?.short_hours_grace_minutes,
    },
  ] as const

  return (
    <>
      <section aria-label="Overtime rules" className={`${CARD} p-3.5`}>
        <form
          noValidate
          className="flex flex-col gap-2.5"
          onSubmit={(event) => {
            event.preventDefault()
            edit.review()
          }}
          onKeyDown={(event) => {
            if (draft && event.key === 'Escape') edit.discard()
          }}
        >
          <div className="flex items-center justify-between gap-2.5">
            <h2 className={`${CARD_TITLE} flex items-center gap-2`}>
              <ClockIcon width={20} height={20} className="text-hr-accent" />
              Overtime rules
            </h2>
            <EditControls
              name="overtime rules"
              editing={draft !== null}
              canSave={edit.changes.length > 0}
              onEdit={() => edit.start(general)}
              onSave={edit.review}
              onDiscard={edit.discard}
            />
          </div>

          {edit.saved && <FormMessage tone="success">{edit.saved}</FormMessage>}

          <div className="grid grid-cols-2 gap-2">
            {fields.map((field) => (
              <Tile key={field.key} label={draft ? `${field.label} (min)` : field.label}>
                {draft ? (
                  <SettingInput
                    label={`${field.label} in minutes`}
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={draft[field.key]}
                    error={edit.errors[field.key]}
                    onChange={(event) => edit.change({ [field.key]: event.target.value })}
                  />
                ) : (
                  <TileValue>{minutes(field.value)}</TileValue>
                )}
              </Tile>
            ))}
          </div>
          {!draft && general?.overtime_grace_minutes != null && (
            <p className={`${MUTED} m-0 flex items-start gap-1.5`}>
              <InfoIcon width={14} height={14} className="mt-0.5 shrink-0" />
              <span>
                Overtime counts after {minutes(general.overtime_grace_minutes)}; time
                within that is grace time.
              </span>
            </p>
          )}
          {updated && <p className={`${MUTED} m-0`}>{updated}</p>}
          <button type="submit" tabIndex={-1} aria-hidden="true" className="hidden" />
        </form>
      </section>

      {edit.confirming && (
        <SaveSettingsDialog
          name="overtime rules"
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
