import { useState } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { PlusIcon } from '../../../components/ui/icons.tsx'
import {
  HR_SETTINGS_YEAR_MAX,
  HR_SETTINGS_YEAR_MIN,
  type HrSettings,
} from '../../../lib/api/endpoints.ts'
import { withUnit } from '../utils/format.ts'
import { AddHolidayDialog } from './AddHolidayDialog.tsx'
import { HolidayRow } from './HolidayRow.tsx'
import { CARD, CARD_TITLE, MUTED } from './SettingsCard.tsx'

const STEP =
  'border-border-strong bg-bg text-text hover:bg-accent-tint focus-visible:outline-accent h-8 w-8 cursor-pointer rounded-lg border text-[15px] leading-none transition-colors focus-visible:outline-2 disabled:pointer-events-none disabled:opacity-40'
const TH = 'bg-table-head px-4 py-[9px] text-left'

/** The chosen year's holidays, with arrows to move between years and a button to add one. */
export function HolidaysCard({
  holidays,
  year,
  loading,
  onYear,
}: {
  holidays: HrSettings['holidays']
  /** The year being asked for. */
  year: number
  /** The rows on screen are still another year's. */
  loading: boolean
  onYear: (year: number) => void
}) {
  const [adding, setAdding] = useState(false)
  /** The backend's message after an add, rename or delete, until another year is chosen. */
  const [added, setAdded] = useState<string | null>(null)
  const showYear = (next: number) => {
    setAdded(null)
    onYear(next)
  }
  // Another year's rows are never shown under the chosen year's number.
  const items = loading ? [] : (holidays?.items ?? [])
  const summary = [
    withUnit(loading ? undefined : (holidays?.total ?? items.length), 'holiday'),
    holidays?.week_off_days ? `weekly off ${holidays.week_off_days}` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <section aria-label="Holidays" className={`${CARD} overflow-clip`}>
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-4">
        <div className="min-w-0">
          <h2 className={CARD_TITLE}>Holidays</h2>
          <p className={`${MUTED} m-0`}>{loading ? 'Loading holidays…' : summary}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label="Previous year"
            disabled={year <= HR_SETTINGS_YEAR_MIN}
            onClick={() => showYear(year - 1)}
            className={STEP}
          >
            <span aria-hidden="true">‹</span>
          </button>
          <strong aria-live="polite" className="text-text font-bold tabular-nums">
            {year}
          </strong>
          <button
            type="button"
            aria-label="Next year"
            disabled={year >= HR_SETTINGS_YEAR_MAX}
            onClick={() => showYear(year + 1)}
            className={STEP}
          >
            <span aria-hidden="true">›</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAdded(null)
              setAdding(true)
            }}
            className="bg-hr-accent text-accent-contrast focus-visible:outline-accent ml-1 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border-none px-3 text-[12px] font-semibold transition-opacity hover:opacity-90 focus-visible:outline-2"
          >
            <PlusIcon width={14} height={14} />
            Add holiday
          </button>
        </div>
      </div>

      {added && (
        <div className="px-4 pb-3">
          <FormMessage tone="success">{added}</FormMessage>
        </div>
      )}

      {items.length === 0 ? (
        <p className={`${MUTED} border-border m-0 border-t px-4 py-10 text-center`}>
          {loading ? 'Loading holidays…' : `No holidays for ${year}.`}
        </p>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full border-collapse">
            <thead className="text-text text-[11px] font-bold uppercase">
              <tr>
                <th scope="col" className={TH}>
                  Date
                </th>
                <th scope="col" className={TH}>
                  Day
                </th>
                <th scope="col" className={TH}>
                  Holiday
                </th>
                <th scope="col" className="bg-table-head w-28 px-4 py-[9px] text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((holiday) => (
                <HolidayRow key={holiday.date} holiday={holiday} onChanged={setAdded} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {adding && (
        <AddHolidayDialog
          onClose={() => setAdding(false)}
          onAdded={(answer, date) => {
            setAdding(false)
            // The new holiday's own year is shown, so it is on screen.
            onYear(Number((answer.holiday?.date ?? date).slice(0, 4)))
            setAdded(answer.message?.trim() || 'Holiday added.')
          }}
        />
      )}
    </section>
  )
}
