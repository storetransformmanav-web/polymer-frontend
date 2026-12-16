import { useState, type ComponentProps } from 'react'
import { CheckOutDialog } from './CheckOutDialog.tsx'

type Props = Omit<ComponentProps<typeof CheckOutDialog>, 'onClose'>

/** The amber **Add Check Out** button of a day with no check out. */
export function AddCheckOutButton({ day, employee, onDone }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="border-warning text-warning bg-bg hover:bg-warning-bg inline-flex h-7 cursor-pointer items-center rounded-lg border px-2 text-[0.74rem] font-semibold whitespace-nowrap transition-colors"
      >
        Add Check Out
      </button>
      {open && (
        <CheckOutDialog
          day={day}
          employee={employee}
          onClose={() => setOpen(false)}
          onDone={(...result) => {
            setOpen(false)
            onDone(...result)
          }}
        />
      )}
    </>
  )
}
