import { useEffect, useId, useState } from 'react'
import {
  AlertTriangleIcon,
  CheckIcon,
  FileTextIcon,
  PencilIcon,
  PinIcon,
  PlusIcon,
  SpinnerIcon,
  TrashIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { IconAction } from '../../../components/ui/IconAction.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { formatDateTimeAmPm } from '../../../lib/format.ts'
import {
  wasEdited,
  type NoteUpdateBody,
  type ProductNote,
} from '../../../lib/api/productNotes.ts'
import {
  NOTE_PAGE_SIZE,
  useAddNote,
  useDeleteNote,
  useProductNotes,
  useUpdateNote,
} from '../hooks/useProductNotes.ts'

/** The design's own limit for one note. */
const NOTE_MAX = 2000

/** How long a success message stays: added, updated and deleted all go away after a second. */
const NOTICE_MS = 1000

const BUTTON =
  'inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 text-[0.8rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

/** "Kairav" → "K", "Aman Sharma" → "AS". */
function initialsOf(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return letters || '?'
}

const when = (value: string) => {
  if (value === '' || Number.isNaN(Date.parse(value))) return ''
  return formatDateTimeAmPm(value)
}

function NoteCard({
  note,
  canChange,
  busy,
  onUpdate,
  onDelete,
}: {
  note: ProductNote
  /** The person may manage products and the backend says this note is theirs to change. */
  canChange: boolean
  /** A change to this note is on its way. */
  busy: boolean
  onUpdate: (id: string, body: NoteUpdateBody) => Promise<{ message: string }>
  /** Asks first (the panel holds the question). */
  onDelete: (note: ProductNote) => void
}) {
  const created = when(note.createdAt)
  const edited = wasEdited(note)
  const boxId = useId()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(note.note)
  const [error, setError] = useState('')
  const changed = draft.trim() !== note.note.trim() && draft.trim() !== ''

  const run = async (body: NoteUpdateBody) => {
    setError('')
    try {
      await onUpdate(note.id, body)
      return true
    } catch (caught) {
      setError(toUserMessage(caught))
      return false
    }
  }
  const startEdit = () => {
    setDraft(note.note)
    setError('')
    setEditing(true)
  }
  const discard = () => {
    setEditing(false)
    setError('')
  }
  const save = async () => {
    if (!changed || busy) return
    if (await run({ note: draft.trim() })) setEditing(false)
  }

  return (
    <article
      className={`border ${note.pinned ? 'border-accent bg-accent-tint/30' : 'border-border-strong bg-surface'}`}
      onKeyDown={(event) => {
        if (editing && event.key === 'Escape') {
          event.stopPropagation()
          discard()
        }
      }}
    >
      <header
        className={`border-border flex flex-wrap items-center gap-2.5 border-b px-4 py-2.5 ${note.pinned ? 'bg-accent-tint' : 'bg-accent-tint/60'}`}
      >
        <span
          aria-hidden="true"
          className="bg-accent flex size-7 shrink-0 items-center justify-center rounded-full text-[0.75rem] font-bold text-white"
        >
          {initialsOf(note.createdBy)}
        </span>
        <span className="text-text text-[0.85rem] font-bold">
          {note.createdBy || 'Unknown'}
        </span>
        {created !== '' && (
          <span className="text-text-muted text-[0.78rem]">{created}</span>
        )}
        <span className="flex-1" />
        {edited && (
          <span className="text-text-muted text-[0.75rem] italic">
            Edited{note.updatedBy ? ` by ${note.updatedBy}` : ''}
            {when(note.updatedAt) !== '' ? `, ${when(note.updatedAt)}` : ''}
          </span>
        )}
        {note.pinned && (
          <span className="border-border-strong bg-surface text-accent inline-flex h-8 items-center gap-1.5 border px-3 text-[0.72rem] font-bold">
            <PinIcon width={12} height={12} fill="currentColor" aria-hidden="true" />
            Pinned
          </span>
        )}
        {canChange && !editing && (
          <span className="flex items-center gap-1.5">
            {/* A pinned note shows the Pinned pill and no pin button: pinning another note unpins it. */}
            {!note.pinned && (
              <IconAction
                label="Pin to the top"
                accessibleLabel="Pin note"
                icon={PinIcon}
                busy={busy}
                onClick={() => void run({ pinned: true })}
              />
            )}
            <IconAction
              label="Edit"
              accessibleLabel="Edit note"
              icon={PencilIcon}
              disabled={busy}
              onClick={startEdit}
            />
            <IconAction
              label="Delete"
              accessibleLabel="Delete note"
              icon={TrashIcon}
              tone="danger"
              disabled={busy}
              onClick={() => onDelete(note)}
            />
          </span>
        )}
        {editing && (
          <span className="flex items-center gap-1.5">
            <IconAction
              label="Save"
              accessibleLabel="Save note"
              icon={CheckIcon}
              tone="primary"
              busy={busy}
              disabled={!changed}
              onClick={() => void save()}
            />
            <IconAction
              label="Discard"
              accessibleLabel="Discard changes"
              icon={XIcon}
              disabled={busy}
              onClick={discard}
            />
          </span>
        )}
      </header>
      {editing ? (
        <div className="flex flex-col gap-2 px-4 py-3.5">
          <label htmlFor={boxId} className="sr-only">
            Edit note
          </label>
          <textarea
            id={boxId}
            autoFocus
            rows={4}
            maxLength={NOTE_MAX}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="border-border-strong bg-surface text-text focus-visible:outline-accent w-full resize-y border px-3 py-2.5 text-[0.88rem] focus-visible:outline-2"
          />
          <p className="text-text-muted m-0 text-right text-[0.72rem]">
            {draft.length} / {NOTE_MAX}
          </p>
        </div>
      ) : (
        /* Plain text only: the note is never read as markup. */
        <p className="text-text m-0 px-4 py-3.5 text-[0.88rem] leading-relaxed break-words whitespace-pre-line">
          {note.note}
        </p>
      )}
      {error !== '' && (
        <div className="px-4 pb-3.5">
          <FormMessage tone="error">{error}</FormMessage>
        </div>
      )}
    </article>
  )
}

function NoteDeleteDialog({
  note,
  isRemoving,
  error,
  onCancel,
  onConfirm,
}: {
  note: ProductNote
  isRemoving: boolean
  error: string | null
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog
      role="alertdialog"
      title="Delete this note?"
      onClose={onCancel}
      closeDisabled={isRemoving}
      footer={
        <>
          <button
            type="button"
            data-autofocus
            disabled={isRemoving}
            onClick={onCancel}
            className={`${BUTTON} border-border bg-bg text-text hover:border-accent h-10`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isRemoving}
            onClick={onConfirm}
            className={`${BUTTON} bg-danger text-bg h-10 border-transparent hover:opacity-90`}
          >
            {isRemoving && (
              <SpinnerIcon width={14} height={14} className="animate-spin" />
            )}
            Yes, delete
          </button>
        </>
      }
    >
      <p>Are you sure you want to delete this note? This can&apos;t be undone.</p>
      <p className="border-danger/40 bg-danger-bg text-text mt-3 line-clamp-4 border px-3 py-2 text-[0.82rem] break-words whitespace-pre-line">
        {note.note}
      </p>
      <p className="text-text-muted mt-2 text-[0.78rem]">
        The text stays in the product&apos;s activity.
      </p>
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>
  )
}

function NoteComposer({
  productId,
  shop,
  onAdded,
  pinnedElsewhere,
  unpinOthers,
}: {
  productId: string
  shop: string | undefined
  onAdded: (message: string) => void
  /** Another note is pinned now: pinning this one takes the pin from it. */
  pinnedElsewhere: boolean
  /** Takes the pin off the other pinned note(s); throws when that is refused. */
  unpinOthers: () => Promise<void>
}) {
  const boxId = useId()
  const [text, setText] = useState('')
  const [pinned, setPinned] = useState(false)
  const add = useAddNote(productId, shop)
  const [unpinError, setUnpinError] = useState('')
  const [working, setWorking] = useState(false)
  const empty = text.trim().length === 0

  const submit = async () => {
    if (empty || add.isAdding || working) return
    setUnpinError('')
    try {
      if (pinned) {
        setWorking(true)
        try {
          await unpinOthers()
        } catch (caught) {
          setUnpinError(toUserMessage(caught))
          return
        } finally {
          setWorking(false)
        }
      }
      const result = await add.add({ note: text.trim(), pinned })
      setText('')
      setPinned(false)
      add.reset()
      onAdded(result.message)
    } catch {
      // The refusal shows under the button and what was typed stays in the box.
    }
  }

  return (
    <section className="border-border-strong bg-surface border">
      <div className="border-border-strong bg-accent-tint/60 flex items-center gap-2.5 border-b px-4 py-3">
        <FileTextIcon width={18} height={18} className="text-accent" />
        <h3 className="text-text m-0 text-[0.88rem] font-bold">Add a note</h3>
      </div>
      <div className="flex flex-col gap-3 p-4">
        <label htmlFor={boxId} className="text-text-muted text-[0.75rem] font-semibold">
          Internal note · only staff can see it
        </label>
        <textarea
          id={boxId}
          rows={5}
          maxLength={NOTE_MAX}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="e.g. Customer prefers the matt finish."
          className="border-border-strong bg-surface text-text focus-visible:outline-accent w-full resize-y border px-3 py-2.5 text-[0.88rem] focus-visible:outline-2"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-text flex min-h-9 cursor-pointer items-center gap-2 text-[0.82rem] font-semibold">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(event) => setPinned(event.target.checked)}
              className="accent-accent size-[18px]"
            />
            Pin this note to the top
          </label>
          <span className="text-text-muted text-[0.75rem]">
            {text.length} / {NOTE_MAX}
          </span>
        </div>
        {pinned && pinnedElsewhere && (
          <p className="text-text-muted m-0 text-[0.75rem] leading-snug">
            Only one note can be pinned. The note that is pinned now will be unpinned.
          </p>
        )}
        <button
          type="button"
          disabled={empty || add.isAdding || working}
          onClick={() => void submit()}
          className="bg-accent hover:bg-accent/90 disabled:bg-border-strong disabled:text-text-muted inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border-0 text-[0.88rem] font-bold text-white transition-colors disabled:cursor-not-allowed"
        >
          <PlusIcon width={16} height={16} />
          {add.isAdding || working ? 'Adding…' : 'Add note'}
        </button>
        {(unpinError || add.error) && (
          <FormMessage tone="error">{unpinError || (add.error ?? '')}</FormMessage>
        )}
      </div>
    </section>
  )
}

/**
 * A product's **Notes** tab: internal notes the backend lists pinned first, then newest, and an Add note
 * box for those who may manage products. Asked for only when the tab is opened. Writes are never retried.
 */
export function ProductNotesPanel({
  productId,
  shop,
  canManage,
}: {
  productId: string
  shop?: string
  canManage: boolean
}) {
  const notes = useProductNotes(productId, shop)
  const changing = useUpdateNote(productId, shop)
  const removing = useDeleteNote(productId, shop)
  const [deleting, setDeleting] = useState<ProductNote | null>(null)
  // `at` makes the same message twice in a row a new notice, so its second showing also goes away.
  const [notice, setNoticeState] = useState<{ text: string; at: number } | null>(null)
  const setNotice = (text: string) =>
    setNoticeState(text === '' ? null : { text, at: Date.now() })
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNoticeState(null), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])
  const [pinningId, setPinningId] = useState<string | null>(null)

  // Only one note can be pinned. Pinned notes are listed first, so the pinned one is on page 1.
  const pinnedNow = notes.items.filter((item) => item.pinned)
  const mayChange = (item: ProductNote) => canManage && item.canEdit

  /**
   * Takes the pin off every other pinned note this person may change, one at a time, before another
   * note is pinned (so a failure never leaves two). A pinned note they may not change is left to the
   * backend, which decides.
   */
  const unpinOthers = async (exceptId?: string) => {
    for (const other of pinnedNow) {
      if (other.id === exceptId || !mayChange(other)) continue
      await changing.update({ id: other.id, body: { pinned: false } })
    }
  }

  const confirmDelete = async () => {
    if (!deleting || removing.isRemoving) return
    try {
      const result = await removing.remove(deleting.id)
      setDeleting(null)
      setNotice(result.message)
      // The last note of a later page was removed: step back so the page is not empty.
      if (notes.page > 1 && notes.items.length === 1) notes.setPage(notes.page - 1)
    } catch {
      // The refusal shows inside the question, which stays open.
    }
  }

  const list = notes.error ? (
    <div
      role="alert"
      className="border-danger/40 bg-danger-bg flex flex-col items-start gap-2.5 border p-4"
    >
      <p className="text-danger m-0 flex items-center gap-2 text-[0.88rem] font-bold">
        <AlertTriangleIcon width={16} height={16} />
        Couldn&apos;t load the notes
      </p>
      <p className="text-text m-0 text-[0.82rem]">{notes.error}</p>
      <button
        type="button"
        onClick={notes.retry}
        className={`${BUTTON} border-border-strong bg-surface text-text hover:border-accent`}
      >
        Try again
      </button>
    </div>
  ) : notes.isPending ? (
    <div className="flex flex-col gap-3" aria-busy="true">
      {[0, 1].map((row) => (
        <div key={row} className="border-border border">
          <div className="bg-accent-tint/60 flex items-center gap-2.5 px-4 py-2.5">
            <span className="bg-table-head size-7 animate-pulse rounded-full" />
            <span className="bg-table-head h-3 w-24 animate-pulse" />
          </div>
          <div className="flex flex-col gap-2 px-4 py-3.5">
            <span className="bg-table-head/60 h-3 w-[90%] animate-pulse" />
            <span className="bg-table-head/60 h-3 w-[60%] animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  ) : notes.items.length === 0 ? (
    <div className="border-border-strong bg-surface flex flex-col items-center gap-2.5 border px-6 py-10 text-center">
      <span className="border-border-strong bg-accent-tint text-accent flex size-[52px] items-center justify-center rounded-full border">
        <FileTextIcon width={24} height={24} />
      </span>
      <p className="text-text m-0 text-[0.95rem] font-bold">No notes on this product</p>
      <p className="text-text-muted m-0 max-w-72 text-[0.82rem] leading-relaxed">
        {canManage
          ? 'Add an internal note for your team. Only staff can see it.'
          : 'Nobody has added an internal note yet.'}
      </p>
    </div>
  ) : (
    <div className="flex flex-col gap-3" aria-busy={notes.isFetching}>
      {notes.items.map((note) => (
        <NoteCard
          key={note.id}
          note={note}
          canChange={canManage && note.canEdit}
          busy={changing.pendingId === note.id || pinningId === note.id}
          onDelete={(target) => {
            removing.reset()
            setDeleting(target)
          }}
          onUpdate={async (id, body) => {
            setPinningId(body.pinned === true ? id : null)
            try {
              if (body.pinned === true) await unpinOthers(id)
              const result = await changing.update({ id, body })
              setNotice(result.message)
              return result
            } finally {
              setPinningId(null)
            }
          }}
        />
      ))}
    </div>
  )

  return (
    <div className="flex flex-wrap items-start gap-5">
      {deleting && (
        <NoteDeleteDialog
          note={deleting}
          isRemoving={removing.isRemoving}
          error={removing.error}
          onCancel={() => setDeleting(null)}
          onConfirm={() => void confirmDelete()}
        />
      )}
      {canManage && (
        <div className="min-w-64 flex-[0_1_21rem]">
          <NoteComposer
            productId={productId}
            shop={shop}
            onAdded={setNotice}
            pinnedElsewhere={pinnedNow.length > 0}
            unpinOthers={() => unpinOthers()}
          />
        </div>
      )}
      <div className="flex min-w-0 flex-[999_1_30rem] flex-col gap-3">
        {notice && <FormMessage tone="success">{notice.text}</FormMessage>}
        {list}
        {notes.data && notes.data.total > NOTE_PAGE_SIZE && (
          <PaginationFooter
            compact
            page={notes.data.page}
            pageSize={NOTE_PAGE_SIZE}
            total={notes.data.total}
            totalPages={notes.data.totalPages}
            onPageChange={notes.setPage}
            onPageSizeChange={() => undefined}
            sizes={[NOTE_PAGE_SIZE]}
          />
        )}
      </div>
    </div>
  )
}
