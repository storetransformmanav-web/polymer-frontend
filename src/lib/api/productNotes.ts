/**
 * A product's **Notes** tab: `GET /products/{id}/notes` (internal notes, pinned first, then newest) and
 * `POST /products/{id}/notes` (`{ note, pinned }`). Read leniently: a field in an unexpected form shows
 * as empty, never fails the tab. No wording is written in the app: names, dates and the message are the
 * backend's.
 */

type Raw = Record<string, unknown>

const isRaw = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const words = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''

export interface ProductNote {
  id: string
  /** The note as written: kept exactly, line breaks included. */
  note: string
  pinned: boolean
  createdBy: string
  createdAt: string
  updatedBy: string
  updatedAt: string
  /** The backend says whether the signed-in person may change this note. */
  canEdit: boolean
}

export interface ProductNoteList {
  items: ProductNote[]
  total: number
  page: number
  totalPages: number
}

function personOf(value: unknown): string {
  if (isRaw(value)) return words(value.full_name ?? value.name ?? value.email)
  return words(value)
}

export function readNote(raw: unknown): ProductNote | null {
  if (!isRaw(raw)) return null
  const id = words(raw.id)
  if (id === '') return null
  return {
    id,
    note: typeof raw.note === 'string' ? raw.note : '',
    pinned: raw.pinned === true,
    createdBy: personOf(raw.created_by),
    createdAt: words(raw.created_at),
    updatedBy: personOf(raw.updated_by),
    updatedAt: words(raw.updated_at),
    canEdit: raw.can_edit === true,
  }
}

export function readNoteList(data: unknown): ProductNoteList {
  const top = isRaw(data) ? data : {}
  const items = (Array.isArray(top.items) ? top.items : [])
    .map(readNote)
    .filter((item): item is ProductNote => item !== null)
  const number = (value: unknown) => {
    const n = Number(value)
    return typeof value === 'number' || typeof value === 'string'
      ? Number.isFinite(n)
        ? n
        : null
      : null
  }
  return {
    items,
    total: number(top.total) ?? items.length,
    page: number(top.page) || 1,
    totalPages: number(top.total_pages) || 1,
  }
}

/** The answer of adding a note: the note (under `note`) and the backend's message. */
export function readNoteWrite(data: unknown): {
  note: ProductNote | null
  message: string
} {
  const top = isRaw(data) ? data : {}
  return { note: readNote(top.note), message: words(top.message) }
}

/**
 * A note was edited when it was updated after it was created. The two stamps are compared as times,
 * never as text, and a missing or unreadable one counts as not edited.
 */
export function wasEdited(note: ProductNote): boolean {
  const created = Date.parse(note.createdAt)
  const updated = Date.parse(note.updatedAt)
  if (Number.isNaN(created) || Number.isNaN(updated)) return false
  return updated - created > 1000
}

export interface ProductNoteParams {
  page?: number
  page_size?: number
  shop?: string
}

/** Only what changes is sent: the new text, the new pin state, or both. */
export interface NoteUpdateBody {
  note?: string
  pinned?: boolean
}

export interface NoteCreateBody {
  note: string
  pinned: boolean
}
