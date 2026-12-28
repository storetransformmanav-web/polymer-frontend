import { useState } from 'react'
import { DoubleClickEdit } from '../../../components/ui/DoubleClickEdit.tsx'
import type { PriceList } from '../../../lib/api/pricing.ts'
import { usePricingWrites } from '../hooks/usePricing.ts'
import { PricingConfirmDialog } from './PricingConfirmDialog.tsx'

interface Props {
  list: PriceList
  field: 'name' | 'note'
  canEdit: boolean
  onSaved: (message: string) => void
  /** Draw it as plain heading text (the title) instead of a labelled chip, with no pencil. */
  asTitle?: boolean
  /** A text area, for a long note. */
  multiline?: boolean
}

const LABELS = { name: 'Name', note: 'Note' } as const

/**
 * A list's name or note, changed where it is shown: double-click it (or its small pencil), type, press
 * Enter, and a question shows old → new; only "Yes, update" sends `{ name }` or `{ note }`.
 */
export function ListFieldEdit({
  list,
  field,
  canEdit,
  onSaved,
  asTitle = false,
  multiline = false,
}: Props) {
  const { update } = usePricingWrites()
  const [asking, setAsking] = useState<string | null>(null)
  const saved = list[field]
  const label = LABELS[field]

  return (
    <>
      {canEdit ? (
        <DoubleClickEdit
          value={saved}
          label={`${label} of ${list.code}`}
          maxLength={field === 'name' ? 200 : 500}
          showIcon={!asTitle}
          multiline={multiline}
          className={
            asTitle ? 'font-[inherit] text-[length:inherit] leading-[inherit]' : ''
          }
          validate={(next) =>
            field === 'name' && next.trim() === '' ? 'Enter a name.' : null
          }
          onCommit={(next) => {
            if (next.trim() !== saved) setAsking(next.trim())
          }}
          display={
            <span className="break-words">
              {saved || <span className="text-text-muted">No {label.toLowerCase()}</span>}
            </span>
          }
        />
      ) : (
        <span className="break-words">{saved || '—'}</span>
      )}
      {asking !== null && (
        <PricingConfirmDialog
          title={`Update ${list.name}?`}
          confirmLabel="Yes, update"
          onClose={() => setAsking(null)}
          onConfirm={async () => {
            const answer = await update.mutateAsync({
              code: list.code,
              kind: list.kind,
              body: { [field]: asking },
            })
            setAsking(null)
            onSaved(answer.message)
          }}
        >
          <div className="text-left text-[0.88rem]">
            <p className="text-text-muted m-0 text-[0.72rem] font-bold uppercase">
              {label}
            </p>
            <p className="text-text-muted m-0 line-through">{saved || '—'}</p>
            <p className="text-text m-0 font-semibold">→ {asking || '—'}</p>
          </div>
        </PricingConfirmDialog>
      )}
    </>
  )
}
