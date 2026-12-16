/** The fields that say whether a day was left without a check out (a list row or a grid cell). */
interface Day {
  status?: string | null
  state?: string | null
  tone?: string | null
  check_in_time?: string | null
  check_in_at?: string | null
  check_out_time?: string | null
  check_out_at?: string | null
}

export const hasCheckOut = (day: Day) => Boolean(day.check_out_at || day.check_out_time)

/**
 * A past day that is incomplete, or has a check in and no check out. **Today is never one** — the
 * person may still be at work. A check out the answer doesn't mention at all is not "missing".
 */
export function needsAttention(date: string, day: Day, today: string): boolean {
  if (!date || date >= today) return false
  if (day.status === 'incomplete' || day.tone === 'incomplete') return true
  if (day.state === 'working' || day.state === 'on_break') return false
  const checkedIn = Boolean(day.check_in_at || day.check_in_time)
  const out = [day.check_out_at, day.check_out_time]
  return (
    checkedIn && !hasCheckOut(day) && out.some((value) => value === null || value === '')
  )
}
