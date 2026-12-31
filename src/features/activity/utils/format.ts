import { safeUrl } from '../../../lib/safeUrl.ts'
import type { BadgeTone } from '../../../components/ui/Badge.tsx'
import type { ActivityItem } from '../../../lib/api/endpoints.ts'

/** "list_products" → "List products" — the machine action name, readable. */
export function actionLabel(action: string): string {
  const words = action.replace(/[_-]+/g, ' ').trim()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : action
}

// Record identifiers a person can't read: UUIDs, Shopify GIDs, "#17516" and long numbers.
const ID_PATTERNS = [
  /gid:\/\/shopify\/\S+/gi,
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
  /#\d+\b/g,
  /\b\d{5,}\b/g,
]

/**
 * The summary as a sentence for people: record IDs are dropped ("Kairav viewed inventory
 * 1228e801-…" → "Kairav viewed inventory", "viewed order 17516" → "viewed an order") — the
 * details panel still has the full request. Falls back to the action's name.
 */
export function readableSummary(
  summary: string | null | undefined,
  action: string,
): string {
  let text = summary ?? ''
  for (const pattern of ID_PATTERNS) text = text.replace(pattern, ' ')
  text = text
    .replace(/\s+([,.;:)])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s,:;-]+$/, '')
    .trim()
  // "viewed order" (its ID removed) reads better as "viewed an order".
  if (text !== (summary ?? '').trim()) {
    text = text.replace(
      /\b(viewed|updated|deleted|created|synced|pushed|checked|opened|edited) (order|product|customer|user|inventory item|variant|lock|collection|image)$/i,
      (_, verb: string, noun: string) =>
        `${verb} ${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`,
    )
  }
  return text || actionLabel(action)
}

/** The acting user's name for a log row: name, else email, else "System" (no user). */
export function actorName(user: ActivityItem['user']): string {
  return user?.full_name?.trim() || user?.email || 'System'
}

/** Reads (GET) are neutral; writes stand out, deletes most of all. */
export function methodTone(method: string | null | undefined): BadgeTone {
  switch (method?.toUpperCase()) {
    case 'POST':
      return 'success'
    case 'PUT':
    case 'PATCH':
      return 'warning'
    case 'DELETE':
      return 'danger'
    default:
      return 'neutral'
  }
}

/** 2xx success, 3xx neutral, 4xx warning, 5xx danger. */
export function statusTone(code: number | null | undefined): BadgeTone {
  if (code === null || code === undefined) return 'neutral'
  if (code < 300) return 'success'
  if (code < 400) return 'neutral'
  if (code < 500) return 'warning'
  return 'danger'
}

/** "81 ms" / "1.2 s" / "—". */
export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—'
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`
}

/** Pretty-printed JSON for display as plain text (never as markup). */
export function toJson(value: unknown): string {
  return JSON.stringify(value, null, 2) ?? ''
}

/** True for an object with at least one key (the API sends `null` or `{}` when empty). */
export function hasEntries(value: Record<string, unknown> | null | undefined): boolean {
  return value !== null && value !== undefined && Object.keys(value).length > 0
}

/** "page_size" → "page size": a key as a person would say it. */
const keyWords = (key: string) => key.replace(/[_-]+/g, ' ').trim()

/**
 * An entry's `details` as readable lines instead of JSON: nested keys are joined with " · "
 * (`query` / `page_size` → "query · page size"), values are text, lists are joined with commas.
 * At most 40 lines and 4 levels deep; the result is plain text, never markup.
 */
export function detailLines(
  value: unknown,
  path: string[] = [],
): { label: string; value: string }[] {
  if (value === null || value === undefined || path.length > 4) return []
  if (Array.isArray(value)) {
    const simple = value.every((item) => item === null || typeof item !== 'object')
    if (simple)
      return [{ label: path.map(keyWords).join(' · '), value: value.join(', ') }]
    return value.flatMap((item, index) => detailLines(item, [...path, String(index + 1)]))
  }
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .flatMap(([key, inner]) => detailLines(inner, [...path, key]))
      .slice(0, 40)
  }
  return [{ label: path.map(keyWords).join(' · '), value: String(value) }]
}

export interface ChangedImages {
  added: string[]
  removed: string[]
}

const IMAGE_FILE = /\.(?:png|jpe?g|gif|webp|avif|bmp|svg)$/i

/** Every http(s) address in a value (text, list or object) whose file is a picture. */
function imageAddresses(value: unknown, depth = 0): string[] {
  if (depth > 4 || value === null || value === undefined) return []
  if (typeof value === 'string') {
    const url = safeUrl(value.trim())
    if (!url) return []
    try {
      return IMAGE_FILE.test(new URL(url).pathname) ? [url] : []
    } catch {
      return []
    }
  }
  if (Array.isArray(value))
    return value.flatMap((entry) => imageAddresses(entry, depth + 1))
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).flatMap((entry) =>
      imageAddresses(entry, depth + 1),
    )
  }
  return []
}

/**
 * The pictures an entry's `changes` added (the `to` side) or took away (the `from` side), each
 * address once, safe http(s) only — so the accordion can show them as small pictures.
 */
export function changedImages(changes: unknown): ChangedImages {
  const added: string[] = []
  const removed: string[] = []
  if (!changes || typeof changes !== 'object' || Array.isArray(changes))
    return { added, removed }
  for (const change of Object.values(changes as Record<string, unknown>)) {
    if (!change || typeof change !== 'object' || Array.isArray(change)) continue
    const { to, from } = change as { to?: unknown; from?: unknown }
    for (const url of imageAddresses(to)) if (!added.includes(url)) added.push(url)
    for (const url of imageAddresses(from)) if (!removed.includes(url)) removed.push(url)
  }
  return { added: added.slice(0, 20), removed: removed.slice(0, 20) }
}
