import { createPortal } from 'react-dom'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { PencilIcon } from '../../../components/ui/icons.tsx'
import type { FieldErrors, RoleDraft } from '../utils/draft.ts'
import { SettingInput } from './EditControls.tsx'
import { ADD_BUTTON, MUTED, PLAIN_BUTTON } from './SettingsCard.tsx'

const FORM_ID = 'role-schedule-form'
const LABEL = 'text-text flex flex-col gap-1 text-[0.8rem] font-semibold'

/**
 * A role's schedule: its working days, daily hours, shift start and late grace. "Review changes"
 * leads to the question; nothing is sent from here.
 */
export function RoleEditDialog({
  name,
  draft,
  errors,
  canSave,
  onChange,
  onReview,
  onClose,
}: {
  name: string
  draft: RoleDraft
  errors: FieldErrors
  canSave: boolean
  onChange: (changes: Partial<RoleDraft>) => void
  onReview: () => void
  onClose: () => void
}) {
  return createPortal(
    <Dialog
      title={`Edit ${name}`}
      role="dialog"
      banded
      subtitle="Working days and hours"
      onClose={onClose}
      icon={
        <span
          aria-hidden="true"
          className="bg-accent-tint text-accent border-accent/20 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
        >
          <PencilIcon width={17} height={17} />
        </span>
      }
      footer={
        <>
          <button type="button" onClick={onClose} className={PLAIN_BUTTON}>
            Cancel
          </button>
          <button
            type="submit"
            form={FORM_ID}
            disabled={!canSave}
            className={`${ADD_BUTTON} disabled:pointer-events-none disabled:opacity-50`}
          >
            Review changes
          </button>
        </>
      }
    >
      <form
        id={FORM_ID}
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          onReview()
        }}
      >
        <div className={LABEL}>
          <span>Working days</span>
          <div role="group" aria-label="Working days" className="grid grid-cols-7 gap-1">
            {draft.days.map((day) => (
              <button
                key={day.key}
                type="button"
                aria-pressed={day.working}
                title={`${day.label}: click to make it a ${day.working ? 'day off' : 'working day'}`}
                onClick={() =>
                  onChange({
                    days: draft.days.map((item) =>
                      item.key === day.key ? { ...item, working: !item.working } : item,
                    ),
                  })
                }
                className={`focus-visible:outline-accent min-h-10 cursor-pointer rounded-lg border text-[12px] font-semibold focus-visible:outline-2 ${
                  day.working
                    ? 'bg-hr-accent border-hr-accent text-accent-contrast'
                    : 'border-border-strong text-hr-muted border-dashed bg-transparent'
                }`}
              >
                {day.label}
              </button>
            ))}
          </div>
        </div>
        <div className={LABEL}>
          <span aria-hidden="true">Daily hours</span>
          <SettingInput
            label={`Daily hours for ${name}`}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.25"
            value={draft.dailyHours}
            error={errors.dailyHours}
            onChange={(event) => onChange({ dailyHours: event.target.value })}
          />
        </div>
        <div className={LABEL}>
          <span aria-hidden="true">Shift start</span>
          <SettingInput
            label={`Shift start for ${name}`}
            type="time"
            value={draft.shiftStart}
            onChange={(event) => onChange({ shiftStart: event.target.value })}
          />
        </div>
        <div className={LABEL}>
          <span aria-hidden="true">Late grace (minutes)</span>
          <SettingInput
            label={`Late grace in minutes for ${name}`}
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            value={draft.lateGrace}
            error={errors.lateGrace}
            onChange={(event) => onChange({ lateGrace: event.target.value })}
          />
        </div>
        <p className={`${MUTED} m-0`}>Weekly hours update after saving.</p>
      </form>
    </Dialog>,
    document.body,
  )
}
