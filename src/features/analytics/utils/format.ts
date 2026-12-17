export { SALES_RANGE_PRESETS } from '../../../components/ui/salesRangePresets.ts'
export * from '../../../lib/salesFormat.ts'

/** "11:09" — the clock time of an ISO moment, on the store's (UK) clock; null when unreadable. */
export function formatTime(value: string): string | null {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}
