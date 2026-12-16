import { ChevronRightIcon } from '../../../components/ui/icons.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { currentMonth, monthOptions, shiftMonth } from '../utils/month.ts'

const SQUARE_BUTTON =
  'border-border bg-bg text-text hover:border-accent inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors disabled:pointer-events-none disabled:opacity-40'

/** The previous / next arrows around the month dropdown: the grid's and an employee's date filter. */
export function MonthPicker({
  id,
  month,
  onChange,
}: {
  /** The dropdown's id: both pickers can be in the page at once. */
  id: string
  month: string
  onChange: (month: string) => void
}) {
  const options = monthOptions()
  const oldest = options[options.length - 1].value
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Previous month"
        disabled={month <= oldest}
        onClick={() => onChange(shiftMonth(month, -1))}
        className={SQUARE_BUTTON}
      >
        <ChevronRightIcon width={16} height={16} className="rotate-180" />
      </button>
      <div className="w-44">
        <SelectField
          id={id}
          label="Month"
          hideLabel
          value={month}
          options={options}
          onChange={onChange}
        />
      </div>
      <button
        type="button"
        aria-label="Next month"
        disabled={month >= currentMonth()}
        onClick={() => onChange(shiftMonth(month, 1))}
        className={SQUARE_BUTTON}
      >
        <ChevronRightIcon width={16} height={16} />
      </button>
    </div>
  )
}
