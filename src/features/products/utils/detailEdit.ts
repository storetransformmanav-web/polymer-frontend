import { readMatchingItems } from '../../../lib/api/matchingItems.ts'
import type {
  DetailField,
  DetailFields,
  OperationsVariant,
} from '../../../lib/api/productOperations.ts'

/**
 * The pure rules of editing a variant's **Stock & details** by group (`PATCH /products/{id}/operations/
 * {variant_id}`). A box holds text; a size holds three texts (length, width, height in mm). Everything about a
 * field — its type, limits, choices and `patch_key` — comes from `GET /product-details/fields`.
 */

/** A box's value while editing: a size is `[length, width, height]`, everything else one text. */
export type DraftValue = string | string[]

const SIZE_PARTS = ['length_mm', 'width_mm', 'height_mm'] as const

const isRaw = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const text = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''

/** What the edit box starts with, from the value as the backend sent it. */
export function startDraft(field: DetailField, raw: unknown): DraftValue {
  if (field.type === 'size') {
    const size = isRaw(raw) ? raw : {}
    return SIZE_PARTS.map((part) => text(size[part]))
  }
  if (field.type === 'yes_no') return raw === true ? 'yes' : raw === false ? 'no' : ''
  // The matching items: the ids of the chosen variants ([] = "No").
  if (field.type === 'items') return readMatchingItems(raw).map((item) => item.id)
  return text(raw)
}

export const sameDraft = (a: DraftValue, b: DraftValue): boolean =>
  JSON.stringify(a) === JSON.stringify(b)

/** A decimal typed as text (`7`, `7.5`, `21.50`); no signs, no exponent. */
const DECIMAL = /^\d+(\.\d+)?$/

/** The reason a typed value can't be saved (the backend's limits), or '' when it is fine. */
export function fieldError(field: DetailField, draft: DraftValue): string {
  const { limits } = field
  const label = field.label || field.key
  if (field.type === 'items') return ''
  if (field.type === 'size') {
    const parts = Array.isArray(draft) ? draft : ['', '', '']
    const filled = parts.filter((part) => part !== '')
    if (filled.length === 0) return ''
    if (filled.length < 3)
      return `${label}: fill in length, width and height, or leave all empty.`
    for (const part of parts) {
      if (!/^\d+$/.test(part)) return `${label}: use whole numbers (mm).`
      const number = Number(part)
      if (limits.min !== null && number < limits.min)
        return `${label}: at least ${limits.min} mm.`
      if (limits.max !== null && number > limits.max)
        return `${label}: at most ${limits.max} mm.`
    }
    return ''
  }
  const value = typeof draft === 'string' ? draft.trim() : ''
  if (value === '') return ''
  if (field.type === 'number') {
    if (!/^\d+$/.test(value)) return `${label}: use a whole number.`
  } else if (field.type === 'decimal' || field.type === 'money') {
    if (!DECIMAL.test(value)) return `${label}: use a number, for example 7.5.`
    const places = value.split('.')[1]?.length ?? 0
    if (limits.decimalPlaces !== null && places > limits.decimalPlaces)
      return `${label}: at most ${limits.decimalPlaces} decimal places.`
  }
  if (field.type === 'number' || field.type === 'decimal' || field.type === 'money') {
    const number = Number(value)
    if (limits.min !== null && number < limits.min)
      return `${label}: at least ${limits.min}.`
    if (limits.greaterThan !== null && number <= limits.greaterThan)
      return `${label}: must be more than ${limits.greaterThan}.`
    if (limits.max !== null && number > limits.max)
      return `${label}: at most ${limits.max}.`
  }
  if (limits.maxLength !== null && value.length > limits.maxLength)
    return `${label}: at most ${limits.maxLength} characters.`
  if (limits.pattern !== '') {
    try {
      if (!new RegExp(limits.pattern).test(value))
        return `${label}: ${limits.patternHint || 'not in the expected form.'}`
    } catch {
      // A pattern this browser can't read: the backend checks it.
    }
  }
  return ''
}

/** The value to send for a box: `null` empties the field (the Sage value then shows again). */
export function valueToSend(field: DetailField, draft: DraftValue): unknown {
  // The full list of chosen variant ids; an empty list ([]) is how "No" is saved, never null.
  if (field.type === 'items') return Array.isArray(draft) ? draft : []
  if (field.type === 'size') {
    const parts = Array.isArray(draft) ? draft : []
    if (parts.every((part) => part === '')) return null
    return {
      length_mm: Number(parts[0]),
      width_mm: Number(parts[1]),
      height_mm: Number(parts[2]),
    }
  }
  const value = typeof draft === 'string' ? draft.trim() : ''
  if (value === '') return null
  if (field.type === 'number') return Number(value)
  if (field.type === 'yes_no') return value === 'yes'
  return value
}

export interface DetailChange {
  field: DetailField
  from: DraftValue
  to: DraftValue
}

/** The fields whose box differs from where it started. */
export function changedFields(
  fields: DetailField[],
  start: Record<string, DraftValue>,
  draft: Record<string, DraftValue>,
): DetailChange[] {
  return fields.flatMap((field) => {
    const from = start[field.key]
    const to = draft[field.key]
    if (from === undefined || to === undefined || sameDraft(from, to)) return []
    return [{ field, from, to }]
  })
}

/** The PATCH body: each changed field under its `patch_key`, and nothing else. */
export function buildPatchBody(changes: DetailChange[]): Record<string, unknown> {
  const body: Record<string, unknown> = {}
  for (const { field, to } of changes) {
    const name =
      field.patchKey || (field.type === 'items' ? 'matching_variant_ids' : field.key)
    body[name] = valueToSend(field, to)
  }
  return body
}

/** A draft in words for the "are you sure" question ("260 units", "400 × 300 × 250 mm", "Yes", "—"). */
export function draftText(
  field: DetailField,
  draft: DraftValue,
  labels: Record<string, string> = {},
): string {
  if (field.type === 'items') {
    const ids = Array.isArray(draft) ? draft : []
    return ids.length === 0 ? 'No' : ids.map((id) => labels[id] ?? id).join(', ')
  }
  if (Array.isArray(draft)) {
    return draft.every((part) => part === '') ? '—' : `${draft.join(' × ')} mm`
  }
  if (draft === '') return '—'
  if (field.type === 'yes_no') return draft === 'yes' ? 'Yes' : 'No'
  const choice = field.choices.find((option) => option.value === draft)
  if (choice) return choice.label || choice.value
  return field.unit && field.type !== 'money' && field.type !== 'text'
    ? `${draft} ${field.unit}`
    : draft
}

/**
 * The Pack group isn't needed when the item isn't sold by the pack and a case isn't split into packs
 * (packs per case empty or 1). `values` are the details as the backend sent them.
 */
export function packNotNeeded(values: Record<string, unknown>): boolean {
  if (text(values.sold_as) === 'pack') return false
  const packs = Number(text(values.packs_per_case))
  return text(values.packs_per_case) === '' || !(packs > 1)
}

/** Shown on other cards of the product page already (Overview specifications), so not repeated here. */
const SHOWN_ON_OVERVIEW: ReadonlySet<string> = new Set([
  'description',
  'category',
  'weight_kg',
])

/** The fields of the details section this card draws. */
export function detailFieldsOf(fields: DetailFields): DetailField[] {
  return fields.fields.filter(
    (field) =>
      field.section === 'details' &&
      !SHOWN_ON_OVERVIEW.has(field.key) &&
      (fields.canSeeCosts || !field.costs),
  )
}

/** Fields of this card the backend lists as empty, without the Pack group when it isn't needed. */
export function missingInCard(
  variant: OperationsVariant,
  fields: DetailFields | null,
): string[] {
  if (!fields) return variant.missing
  const shown = new Map(detailFieldsOf(fields).map((field) => [field.key, field]))
  const skipPack = packNotNeeded(variant.values)
  return variant.missing.filter((key) => {
    const field = shown.get(key)
    return field !== undefined && !(skipPack && field.group === 'pack')
  })
}
