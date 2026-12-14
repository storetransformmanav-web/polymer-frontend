import { useEffect, useState } from 'react'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { FieldErrors, SettingChange } from '../utils/draft.ts'

/** How long the "saved" line stays on a card. */
const SAVED_MS = 1000

/**
 * Editing one card: view → fields → "Are you sure?" → saved. The draft is compared with the
 * values as they were when the pencil was pressed. Nothing is sent before the question is
 * answered, and a refusal keeps the question open with the backend's message.
 */
export function useCardEdit<TSource, TDraft>({
  toDraft,
  errorsOf,
  changesOf,
  save,
  saving,
}: {
  toDraft: (source: TSource) => TDraft
  errorsOf: (draft: TDraft) => FieldErrors
  changesOf: (draft: TDraft, source: TSource) => SettingChange[]
  /** Sends the change and answers with the backend's message. */
  save: (draft: TDraft, source: TSource) => Promise<string | null | undefined>
  saving: boolean
}) {
  const [session, setSession] = useState<{ source: TSource; draft: TDraft } | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  useEffect(() => {
    if (!saved) return undefined
    const timer = window.setTimeout(() => setSaved(null), SAVED_MS)
    return () => window.clearTimeout(timer)
  }, [saved])

  const errors = session ? errorsOf(session.draft) : {}
  const changes = session ? changesOf(session.draft, session.source) : []

  function close() {
    setSession(null)
    setShowErrors(false)
    setConfirming(false)
    setFailure(null)
  }

  return {
    draft: session?.draft ?? null,
    changes,
    /** Shown once Save has been pressed. */
    errors: showErrors ? errors : {},
    confirming,
    failure,
    saved,
    saving,
    start: (source: TSource) => {
      setSaved(null)
      setSession({ source, draft: toDraft(source) })
    },
    discard: close,
    change: (patch: Partial<TDraft>) =>
      setSession((current) =>
        current ? { ...current, draft: { ...current.draft, ...patch } } : current,
      ),
    /** Save: check the fields, then ask. */
    review: () => {
      if (!session || changes.length === 0) return
      setShowErrors(true)
      if (Object.keys(errors).length === 0) setConfirming(true)
    },
    cancelConfirm: () => {
      setConfirming(false)
      setFailure(null)
    },
    confirm: async () => {
      if (!session || saving) return
      setFailure(null)
      try {
        const message = await save(session.draft, session.source)
        close()
        setSaved(message?.trim() || 'Saved.')
      } catch (error) {
        setFailure(toUserMessage(error))
      }
    },
  }
}
