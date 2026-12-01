import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  BoltIcon,
  CheckCircleIcon,
  ClockIcon,
  MoonIcon,
} from '../../../components/ui/icons.tsx'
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
import { CARD, CardHeader, MUTED } from './SettingsCard.tsx'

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
      icon: ClockIcon,
    },
    {
      key: 'shortGrace',
      label: 'Short hours grace',
      value: general?.short_hours_grace_minutes,
      icon: MoonIcon,
    },
  ] as const

  return (
    <>
      <section aria-label="Overtime rules" className={`${CARD} p-4`}>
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
          <CardHeader
            icon={BoltIcon}
            title="Overtime Rules"
            note="Grace time for overtime and short hours"
          >
            <EditControls
              name="overtime rules"
              editing={draft !== null}
              canSave={edit.changes.length > 0}
              onEdit={() => edit.start(general)}
              onSave={edit.review}
              onDiscard={edit.discard}
            />
          </CardHeader>

          {edit.saved && <FormMessage tone="success">{edit.saved}</FormMessage>}

          <div className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-2.5">
            {fields.map((field) => (
              <div
                key={field.key}
                className="bg-hr-soft flex min-w-0 items-center gap-3 rounded-[14px] px-3.5 py-3"
              >
                <span aria-hidden="true" className="text-hr-accent shrink-0">
                  <field.icon width={26} height={26} />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="text-text block text-[12px]">
                    {draft ? `${field.label} (min)` : field.label}
                  </span>
                  {draft ? (
                    <SettingInput
                      label={`${field.label} in minutes`}
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={draft[field.key]}
                      error={edit.errors[field.key]}
                      onChange={(event) =>
                        edit.change({ [field.key]: event.target.value })
                      }
                    />
                  ) : (
                    <strong className="text-text block text-[19px] font-bold">
                      {minutes(field.value)}
                    </strong>
                  )}
                </div>
              </div>
            ))}
          </div>
          {updated && (
            <p className={`${MUTED} m-0 flex items-start gap-2`}>
              <span aria-hidden="true" className="text-hr-accent shrink-0">
                <CheckCircleIcon width={16} height={16} />
              </span>
              {updated}
            </p>
          )}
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
