/** Whether a sync panel's days box may hold this text: nothing, or a whole number in the range. */
export function canTypeDays(text: string, min: number, max: number): boolean {
  if (text === '') return true
  if (!/^\d+$/.test(text)) return false
  const days = Number(text)
  return days >= min && days <= max
}
