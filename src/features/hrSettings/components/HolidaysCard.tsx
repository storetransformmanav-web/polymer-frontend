import { useState } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { CalendarCheckIcon, PlusIcon } from '../../../components/ui/icons.tsx'
import {
  HR_SETTINGS_YEAR_MAX,
  HR_SETTINGS_YEAR_MIN,
  type HrSettings,
} from '../../../lib/api/endpoints.ts'
import { withUnit } from '../utils/format.ts'
import { AddHolidayDialog } from './AddHolidayDialog.tsx'
import { HolidayRow } from './HolidayRow.tsx'
import { ADD_BUTTON, CARD, CardHeader, MUTED } from './SettingsCard.tsx'

const STEP =
  'border-border-strong bg-bg text-text hover:bg-accent-tint focus-visible:outline-accent h-8 w-8 cursor-pointer rounded-lg border text-[15px] leading-none transition-colors focus-visible:outline-2 disabled:pointer-events-none disabled:opacity-40'
const TH = 'bg-table-head/60 px-3 py-2.5 text-left text-[12.5px] font-bold'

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
    holidays?.week_off_days ? `Week off: ${holidays.week_off_days}` : null,
  ]
    .filter(Boolean)
    .join(' • ')
  // The design's two tables: the year's first half of the list, then the rest.
  const half = Math.ceil(items.length / 2)
  const columns = [items.slice(0, half), items.slice(half)].filter(
    (column) => column.length > 0,
  )

  return (
    <section aria-label="Holidays" className={`${CARD} @container overflow-clip`}>
      <div className="p-4">
        <CardHeader
          icon={CalendarCheckIcon}
          title={`Holidays (${year})`}
          note={loading ? 'Loading holidays…' : summary}
        >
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
              className={`${ADD_BUTTON} ml-1`}
            >
              <PlusIcon width={15} height={15} />
              Add Holiday
            </button>
          </div>
        </CardHeader>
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
        <div className="grid items-start gap-x-4 gap-y-3 px-3 pb-3 @[52rem]:grid-cols-2">
          {columns.map((column, index) => (
            <div
              key={index}
              className={`relative min-w-0 overflow-x-auto ${index > 0 ? '@[52rem]:border-border @[52rem]:border-l @[52rem]:pl-4' : ''}`}
            >
              <table className="w-full border-collapse">
                <thead className="text-text">
                  <tr>
                    <th scope="col" className={`${TH} rounded-l-lg`}>
                      Date
                    </th>
                    <th scope="col" className={TH}>
                      Day
                    </th>
                    <th scope="col" className={TH}>
                      Holiday
                    </th>
                    <th scope="col" className={`${TH} w-24 rounded-r-lg !text-right`}>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {column.map((holiday) => (
                    <HolidayRow
                      key={holiday.date}
                      holiday={holiday}
                      onChanged={setAdded}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ))}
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
