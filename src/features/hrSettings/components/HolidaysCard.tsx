import { useState } from 'react'
import { useAccess } from '../../../hooks/useAccess.ts'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { CalendarIcon, ChevronDownIcon, PlusIcon } from '../../../components/ui/icons.tsx'
import { InfoTip } from '../../../components/ui/InfoTip.tsx'
import { SELECT_THEME } from '../../../components/ui/SelectField.tsx'
import {
  HR_SETTINGS_YEAR_MAX,
  HR_SETTINGS_YEAR_MIN,
  type HrSettings,
} from '../../../lib/api/endpoints.ts'
import { withUnit } from '../utils/format.ts'
import { AddHolidayDialog } from './AddHolidayDialog.tsx'
import { HolidayRow } from './HolidayRow.tsx'
import { HolidayTransfer } from './HolidayTransfer.tsx'
import { ADD_BUTTON, CARD, CARD_TITLE, HeadingTile, MUTED } from './SettingsCard.tsx'

/** Every year the settings can show (the API's own limits). */
const YEARS = Array.from(
  { length: HR_SETTINGS_YEAR_MAX - HR_SETTINGS_YEAR_MIN + 1 },
  (_, index) => HR_SETTINGS_YEAR_MIN + index,
)
/**
 * The year list opens **under** its box (the browser otherwise picks the side with more room and
 * covers the cards above), short enough to fit there, and as wide as the box.
 */
const YEAR_LIST =
  '[&::picker(select)]:[position-try-order:normal] [&::picker(select)]:max-h-60! [&::picker(select)]:min-w-28 [&_option]:tabular-nums'
const TH = 'bg-table-head sticky top-0 z-[1] px-4 py-[9px] text-left'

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
  const [exportError, setExportError] = useState<string | null>(null)
  const { canManage } = useAccess('attendance')
  /** The backend's message after an add, rename or delete, until another year is chosen. */
  const [added, setAdded] = useState<string | null>(null)
  const showYear = (next: number) => {
    setAdded(null)
    setExportError(null)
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
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <HeadingTile>
            <CalendarIcon width={20} height={20} />
          </HeadingTile>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className={CARD_TITLE}>Holidays</h2>
              <InfoTip
                label="Holidays"
                text={
                  loading
                    ? 'Loading holidays…'
                    : ['Manage company holidays and non-working days.', summary]
                        .filter(Boolean)
                        .join(' · ')
                }
              />
            </div>
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {/* The select is the whole control, so its themed list opens under it. */}
          <label className="relative block">
            <span className="sr-only">Year</span>
            <select
              aria-live="polite"
              value={year}
              onChange={(event) => showYear(Number(event.target.value))}
              className={`border-border-strong bg-bg text-text focus-visible:outline-accent h-9 w-28 cursor-pointer appearance-none border pr-8 pl-9 text-[13px] font-bold tabular-nums outline-none focus-visible:outline-2 ${SELECT_THEME} ${YEAR_LIST}`}
            >
              {YEARS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
            <CalendarIcon
              width={15}
              height={15}
              className="text-hr-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
            />
            <ChevronDownIcon
              width={14}
              height={14}
              className="text-text-muted pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2"
            />
          </label>
          {canManage && (
            <HolidayTransfer year={year} onMessage={setAdded} onError={setExportError} />
          )}
          <button
            type="button"
            onClick={() => {
              setAdded(null)
              setAdding(true)
            }}
            className={ADD_BUTTON}
          >
            <PlusIcon width={14} height={14} />
            Add Holiday
          </button>
        </div>
      </div>

      {exportError && (
        <div className="px-4 pb-3">
          <FormMessage tone="error">{exportError}</FormMessage>
        </div>
      )}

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
        <div className="relative max-h-[19rem] [scrollbar-width:thin] [scrollbar-color:var(--color-border-strong)_transparent] overflow-auto [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full">
          {/* Only this box scrolls: fixed height, sticky heading, slim scrollbar. */}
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
                <th
                  scope="col"
                  className="bg-table-head sticky top-0 z-[1] w-28 px-4 py-[9px] text-right"
                >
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
