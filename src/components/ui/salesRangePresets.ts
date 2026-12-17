import { addDays, RANGE_PRESETS, toYmd } from './dateRange.ts'
import type { RangePreset } from './dateRange.ts'

const lastDays = (days: number): RangePreset => ({
  label: days === 365 ? 'Last 12 Months' : `Last ${days} Days`,
  range: (today) => ({ from: toYmd(addDays(today, 1 - days)), to: toYmd(today) }),
})

const preset = (label: string) => RANGE_PRESETS.find((item) => item.label === label)!

/**
 * The period choices. "Default period" sends no dates, so the backend uses its own default
 * (the dates it chose are shown on the page). There is no "All Time": the API reads two years
 * at most.
 */
export const SALES_RANGE_PRESETS: RangePreset[] = [
  { label: 'Default period', range: () => ({ from: '', to: '' }) },
  preset('Today'),
  preset('Yesterday'),
  preset('Last 7 Days'),
  lastDays(30),
  preset('Last 60 Days'),
  lastDays(90),
  lastDays(365),
]
