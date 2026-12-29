import type { BadgeTone } from '../../../components/ui/Badge.tsx'
import type { CronJob } from '../../../lib/api/cronJobs.ts'
import { formatDateTimeAmPm } from '../../../lib/format.ts'

export const LIST_PATH = '/cron-jobs'
export const jobPath = (key: string) => `${LIST_PATH}/${encodeURIComponent(key)}`

/** Green working, orange late, red failing, grey switched off / never run. */
export function healthTone(health: string | null | undefined): BadgeTone {
  switch (health) {
    case 'working':
      return 'success'
    case 'late':
      return 'warning'
    case 'failing':
      return 'danger'
    default:
      return 'neutral'
  }
}

/** done → green, partial → orange, failed → red, skipped / anything else → grey. */
export function runTone(status: string | null | undefined): BadgeTone {
  switch (status) {
    case 'done':
      return 'success'
    case 'partial':
      return 'warning'
    case 'failed':
      return 'danger'
    default:
      return 'neutral'
  }
}

/** The backend's words, else the key made readable ("switched_off" → "Switched off"). */
export function plainWord(value: string | null | undefined): string {
  const words = (value ?? '').replace(/[_-]+/g, ' ').trim()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : ''
}

export const healthText = (job: Pick<CronJob, 'health' | 'health_label'>) =>
  job.health_label?.trim() || plainWord(job.health) || '—'

/** A timestamp with AM / PM, or a dash. */
export function when(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : formatDateTimeAmPm(value)
}

/** 41 → "41 s", 125 → "2 min 5 s", null → a dash. */
export function took(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '—'
  if (seconds < 60) return `${Math.round(seconds * 10) / 10} s`
  const minutes = Math.floor(seconds / 60)
  const rest = Math.round(seconds % 60)
  return rest ? `${minutes} min ${rest} s` : `${minutes} min`
}

/**
 * One of a run's "numbers" as "label: value". The API doesn't spell the shape out, so a
 * `{ label, value }` object, a `[label, value]` pair, a plain string or any small object is read.
 */
export function numberText(item: unknown): string {
  if (item === null || item === undefined) return ''
  if (typeof item === 'string' || typeof item === 'number') return String(item)
  if (Array.isArray(item)) return item.map(numberText).filter(Boolean).join(': ')
  if (typeof item === 'object') {
    const record = item as Record<string, unknown>
    const label = record.label ?? record.name ?? record.key
    const value = record.value ?? record.count ?? record.number
    if (label !== undefined && value !== undefined) {
      return `${numberText(label)}: ${numberText(value)}`
    }
    return Object.entries(record)
      .filter(([, v]) => typeof v === 'string' || typeof v === 'number')
      .map(([k, v]) => `${plainWord(k)}: ${v}`)
      .join(', ')
  }
  return ''
}

export const numbersOf = (items: unknown[] | null | undefined): string[] =>
  (items ?? []).map(numberText).filter((line) => line !== '')

/** Any value the backend sends for a name (text, number, or an object with a name) as text. */
export function plainText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    return plainText(record.full_name ?? record.name ?? record.email ?? record.label)
  }
  return ''
}
