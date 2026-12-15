import { useState, type ComponentProps } from 'react'
import { ClockIcon } from '../../../components/ui/icons.tsx'
import { TimeRequestDialog } from './TimeRequestDialog.tsx'

type Employee = ComponentProps<typeof TimeRequestDialog>['employee']

interface RequestHoursButtonProps {
  /** The day of the row it sits in. */
  workDate?: string
  employee?: Employee
  /** Called with the backend's message once the request was sent. */
  onDone?: (message: string) => void
  /** A smaller button for a table cell. */
  compact?: boolean
}

/** **Request hours**: opens the form for a day (a table row's, or today). */
export function RequestHoursButton({
  workDate,
  employee,
  onDone,
  compact = false,
}: RequestHoursButtonProps) {
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState<string | null>(null)
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setSent(null)
          setOpen(true)
        }}
        className={`border-border bg-bg text-text hover:border-accent hover:text-accent hover:bg-accent-tint inline-flex cursor-pointer items-center gap-1.5 rounded-lg border font-semibold whitespace-nowrap transition-colors ${
          compact ? 'h-7 px-2 text-[0.74rem]' : 'h-9 px-3 text-[0.85rem]'
        }`}
      >
        <ClockIcon width={compact ? 13 : 16} height={compact ? 13 : 16} />
        Request hours
      </button>
      {sent && (
        <span role="status" className="text-accent text-[0.74rem]">
          {sent}
        </span>
      )}
      {open && (
        <TimeRequestDialog
          workDate={workDate}
          employee={employee}
          onClose={() => setOpen(false)}
          onDone={(message) => {
            setOpen(false)
            setSent(message || 'Request sent.')
            onDone?.(message)
          }}
        />
      )}
    </>
  )
}
