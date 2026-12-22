/** The answer of `POST /products/{id}/activity/revise`, read leniently: only the documented names matter. */
export interface ProductReviseSkipped {
  /** The activity line that was left alone, when the answer names it. */
  id: string
  /** The backend's own reason. */
  reason: string
}

export interface ProductReviseResult {
  /** How many lines were put back. */
  revised: number
  skipped: ProductReviseSkipped[]
  /** The push that sends the revise to the store; `GET /products/{id}/sync` follows it. */
  pushId: string
  message: string
}

const isRaw = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const text = (value: unknown): string =>
  typeof value === 'string'
    ? value.trim()
    : typeof value === 'number'
      ? String(value)
      : ''

export function readProductRevise(data: unknown): ProductReviseResult {
  const top = isRaw(data) ? data : {}
  const skipped = (Array.isArray(top.skipped) ? top.skipped : []).map(
    (entry): ProductReviseSkipped => {
      if (isRaw(entry)) {
        return {
          id: text(entry.activity_id ?? entry.id),
          reason: text(entry.reason ?? entry.message),
        }
      }
      return { id: '', reason: text(entry) }
    },
  )
  return {
    revised: Array.isArray(top.revised) ? top.revised.length : 0,
    skipped,
    pushId: text(top.push_id),
    message: text(top.message),
  }
}
