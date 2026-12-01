import { useState } from 'react'
import { TrashIcon } from '../../../components/ui/icons.tsx'
import { ROW_ACTION_DANGER, ROW_ACTION_ICON } from '../../../components/ui/rowActions.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { HrHoliday } from '../../../lib/api/endpoints.ts'
import { useCardEdit } from '../hooks/useCardEdit.ts'
import { useDeleteHoliday, useRenameHoliday } from '../hooks/useHrSettingsWrites.ts'
import { renameChanges, renameDraft, renameErrors } from '../utils/draft.ts'
import { DASH, holidayDate } from '../utils/format.ts'
import { DeleteHolidayDialog } from './DeleteHolidayDialog.tsx'
import { EditControls, SettingInput } from './EditControls.tsx'
import { SaveSettingsDialog } from './SaveSettingsDialog.tsx'

const TD = 'text-text px-3 py-1.5'

/** One holiday: its name can be changed (the date is what the API knows it by) or it can be deleted. */
export function HolidayRow({
  holiday,
  onChanged,
}: {
  holiday: HrHoliday
  /** After a rename or a delete: the backend's message, shown above the table. */
  onChanged: (message: string) => void
}) {
  const removal = useDeleteHoliday()
  const [asking, setAsking] = useState(false)

  async function remove() {
    if (removal.isPending) return
    try {
      // Awaited, not a callback: the row leaves the table as soon as the delete is applied.
      const answer = await removal.mutateAsync(holiday.date)
      setAsking(false)
      onChanged(answer.message?.trim() || 'Holiday removed.')
    } catch {
      // The question stays open and shows the backend's message.
    }
  }

  const mutation = useRenameHoliday()
  const edit = useCardEdit({
    toDraft: renameDraft,
    errorsOf: renameErrors,
    changesOf: renameChanges,
    save: async (draft, source: HrHoliday) => {
      const answer = await mutation.mutateAsync({
        date: source.date,
        name: draft.name.trim(),
      })
      onChanged(answer.message?.trim() || 'Holiday renamed.')
      return answer.message
    },
    saving: mutation.isPending,
  })
  const draft = edit.draft
  const day = holidayDate(holiday.date)

  return (
    <tr className="border-border border-t">
      <td className={`${TD} font-bold whitespace-nowrap`}>{day}</td>
      <td className={TD}>
        <span className="bg-accent-tint inline-flex min-w-11 justify-center rounded-full px-2.5 py-1 text-[12px]">
          {holiday.weekday?.slice(0, 3) || DASH}
        </span>
      </td>
      <td className={TD}>
        {draft ? (
          // The box is as wide as its text: a hidden copy of the text sizes the column the box
          // fills (the same font, padding and border, plus a little room for the cursor).
          <span className="inline-grid max-w-full min-w-[8rem] grid-cols-[auto] align-middle">
            <span
              aria-hidden="true"
              className="invisible h-0 overflow-hidden border px-2.5 text-[13px] whitespace-pre"
            >
              {draft.name}
            </span>
            <SettingInput
              autoFocus
              size={1}
              label={`Name of the holiday on ${day}`}
              type="text"
              value={draft.name}
              error={edit.errors.name}
              onChange={(event) => edit.change({ name: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  edit.review()
                } else if (event.key === 'Escape') edit.discard()
              }}
            />
          </span>
        ) : (
          holiday.name
        )}
      </td>
      <td className={TD}>
        <div className="flex items-center justify-end gap-1">
          <EditControls
            name={holiday.name}
            editing={draft !== null}
            canSave={edit.changes.length > 0}
            onEdit={() => edit.start(holiday)}
            onSave={edit.review}
            onDiscard={edit.discard}
          />
          {!draft && (
            <button
              type="button"
              aria-label={`Delete ${holiday.name}`}
              title="Delete"
              onClick={() => {
                removal.reset()
                setAsking(true)
              }}
              className={ROW_ACTION_DANGER}
            >
              <TrashIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
            </button>
          )}
        </div>
        {edit.confirming && (
          <SaveSettingsDialog
            name={`holiday on ${day}`}
            changes={edit.changes}
            saving={edit.saving}
            error={edit.failure}
            onConfirm={() => void edit.confirm()}
            onCancel={edit.cancelConfirm}
          />
        )}
        {asking && (
          <DeleteHolidayDialog
            holiday={holiday}
            deleting={removal.isPending}
            error={removal.isError ? toUserMessage(removal.error) : null}
            onConfirm={() => void remove()}
            onCancel={() => setAsking(false)}
          />
        )}
      </td>
    </tr>
  )
}
