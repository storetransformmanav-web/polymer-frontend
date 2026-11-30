import {
  HR_SETTINGS_YEAR_MAX,
  HR_SETTINGS_YEAR_MIN,
  type HrSettings,
} from '../../../lib/api/endpoints.ts'
import { DASH, holidayDate, withUnit } from '../utils/format.ts'
import { CARD, CARD_TITLE, MUTED } from './SettingsCard.tsx'

const STEP =
  'border-border-strong bg-bg text-text hover:bg-accent-tint focus-visible:outline-accent h-8 w-8 cursor-pointer rounded-lg border text-[15px] leading-none transition-colors focus-visible:outline-2 disabled:pointer-events-none disabled:opacity-40'
const TH = 'bg-table-head px-4 py-[9px] text-left'
const TD = 'px-4 py-[9px]'

/** The chosen year's holidays, with arrows to move between years. */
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
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous year"
            disabled={year <= HR_SETTINGS_YEAR_MIN}
            onClick={() => onYear(year - 1)}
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
            onClick={() => onYear(year + 1)}
            className={STEP}
          >
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </div>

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
              </tr>
            </thead>
            <tbody>
              {items.map((holiday) => (
                <tr
                  key={`${holiday.date}-${holiday.name}`}
                  className="border-border border-t"
                >
                  <td className={`${TD} text-text font-bold whitespace-nowrap`}>
                    {holidayDate(holiday.date)}
                  </td>
                  <td className={`${TD} text-text`}>{holiday.weekday || DASH}</td>
                  <td className={`${TD} text-text`}>{holiday.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
