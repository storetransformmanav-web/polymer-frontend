import { useState, type ReactNode } from 'react'
import { DetailSection } from '../../../components/ui/DetailSection.tsx'
import { IconAction } from '../../../components/ui/IconAction.tsx'
import {
  BoxesIcon,
  CheckIcon,
  GridIcon,
  LayersIcon,
  LinkIcon,
  MapPinIcon,
  PencilIcon,
  ProductsIcon,
  TagIcon,
  XIcon,
  type IconProps,
} from '../../../components/ui/icons.tsx'
import type {
  DetailField,
  DetailFields,
  OperationsVariant,
} from '../../../lib/api/productOperations.ts'
import { useSaveVariantDetails } from '../hooks/useProductOperations.ts'
import {
  buildPatchBody,
  changedFields,
  draftText,
  fieldError,
  detailFieldsOf,
  packNotNeeded,
  startDraft,
  type DraftValue,
} from '../utils/detailEdit.ts'
import { fieldValue } from '../utils/operationsFormat.ts'
import { readMatchingItems } from '../../../lib/api/matchingItems.ts'
import { ConfirmUpdateDialog } from './ConfirmUpdateDialog.tsx'
import { MatchingItemsPicker } from './MatchingItemsPicker.tsx'

/** The three columns of the card: left, middle, right. A group the backend adds later goes in the last one. */
const COLUMNS: string[][] = [
  ['product', 'selling'],
  ['case', 'pack'],
  ['warehouse', 'pallet', 'matching'],
]
const GROUP_ICONS: Record<string, (props: IconProps) => React.JSX.Element> = {
  product: ProductsIcon,
  selling: TagIcon,
  case: BoxesIcon,
  pack: LayersIcon,
  warehouse: MapPinIcon,
  pallet: GridIcon,
  matching: LinkIcon,
}

const INPUT =
  'border-border-strong bg-surface text-text focus:border-accent h-7 w-full border px-2 text-[0.78rem] outline-none'

/** The client's own wording and the backend's help, as one hover text. */
function hoverText(field: DetailField): string {
  const client = field.clientRef
    ? `${field.clientRef} ${field.clientField}: ${field.clientDescription}${field.clientNote ? `. ${field.clientNote}` : ''}`
    : ''
  return [client, field.help].filter(Boolean).join('\n')
}

const editable = (field: DetailField) => field.editable && field.editedIn === 'operations'

function Box({
  field,
  value,
  invalid,
  selfId,
  names,
  onChange,
  onNames,
}: {
  field: DetailField
  value: DraftValue
  invalid: boolean
  selfId: string
  names: Record<string, string>
  onChange: (value: DraftValue) => void
  onNames: (names: Record<string, string>) => void
}) {
  const border = invalid ? ' border-danger' : ''
  if (field.type === 'items') {
    return (
      <MatchingItemsPicker
        label={field.label}
        ids={Array.isArray(value) ? value : []}
        names={names}
        selfId={selfId}
        onChange={(ids, next) => {
          onNames(next)
          onChange(ids)
        }}
      />
    )
  }
  if (field.type === 'size') {
    const parts = Array.isArray(value) ? value : ['', '', '']
    return (
      <div className="grid grid-cols-3 gap-1.5">
        {['Length', 'Width', 'Height'].map((name, index) => (
          <label key={name} className="text-text-muted text-[0.68rem]">
            {name} (mm)
            <input
              inputMode="numeric"
              aria-label={`${field.label} ${name.toLowerCase()}`}
              value={parts[index] ?? ''}
              onChange={(event) =>
                onChange(
                  parts.map((part, at) =>
                    at === index ? event.target.value.replace(/\D/g, '') : part,
                  ),
                )
              }
              className={INPUT + border}
            />
          </label>
        ))}
      </div>
    )
  }
  const text = typeof value === 'string' ? value : ''
  if (field.type === 'choice' || field.type === 'yes_no') {
    const options =
      field.type === 'yes_no'
        ? [
            { value: 'yes', label: 'Yes' },
            { value: 'no', label: 'No' },
          ]
        : field.choices
    return (
      <select
        aria-label={field.label}
        value={text}
        onChange={(event) => onChange(event.target.value)}
        className={INPUT + border}
      >
        <option value="">{field.type === 'yes_no' ? 'Not answered' : '—'}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label || option.value}
          </option>
        ))}
      </select>
    )
  }
  const numeric =
    field.type === 'number' || field.type === 'decimal' || field.type === 'money'
  return (
    <input
      aria-label={field.label}
      inputMode={numeric ? 'decimal' : 'text'}
      maxLength={field.limits.maxLength ?? 200}
      value={text}
      onChange={(event) => onChange(event.target.value)}
      className={INPUT + border}
    />
  )
}

/** The chosen matching products in words, or "No" when there are none. */
function matchingText(value: unknown): string {
  const items = readMatchingItems(value)
  return items.length === 0 ? 'No' : items.map((item) => item.label).join(', ')
}

/**
 * **Stock & details as one panel**: the details section's groups (the backend's order and notes) laid out in
 * three columns inside one card, each group a light heading strip over its fields. For people who may
 * manage products the card's header has **one Edit** that turns every editable field of every group into
 * a box; **Save** checks the backend's limits, asks first (old → new) and sends only the changed fields in
 * one `PATCH` (`null` empties a field, so the Sage value shows again); **Discard** (or Escape) drops it.
 */
export function VariantDetailGroups({
  productId,
  shop,
  variant,
  fields,
  canManage,
  sourceName,
  header,
}: {
  productId: string
  shop?: string
  variant: OperationsVariant
  fields: DetailFields
  canManage: boolean
  sourceName: (key: string) => string
  /** The Sage timestamp and the "N to fill in" badge, drawn beside the title. */
  header: ReactNode
}) {
  const { save, isSaving, error, reset } = useSaveVariantDetails(productId, shop)
  const [editing, setEditing] = useState(false)
  const [start, setStart] = useState<Record<string, DraftValue>>({})
  const [draft, setDraft] = useState<Record<string, DraftValue>>({})
  const [problems, setProblems] = useState<string[]>([])
  const [asking, setAsking] = useState(false)
  const [done, setDone] = useState('')
  const [showPack, setShowPack] = useState(false)
  // The names of the matching items (by variant id), for the chips and the question.
  const [names, setNames] = useState<Record<string, string>>({})

  const facts = new Map(variant.details.map((fact) => [fact.key, fact]))
  const reasons = new Map(
    variant.missingReasons.map((item) => [item.field, item.message]),
  )
  const all = detailFieldsOf(fields)
  const skipPack = packNotNeeded(variant.values)
  const groups = fields.groups
    .filter((group) => group.section === 'details')
    .map((group) => ({ group, list: all.filter((field) => field.group === group.key) }))
    .filter(({ list }) => list.length > 0)
  const editList = all.filter(editable)
  const mayEdit = canManage && fields.canEdit && editList.length > 0

  function begin() {
    const initial: Record<string, DraftValue> = {}
    for (const field of editList) {
      initial[field.key] = startDraft(field, variant.values[field.key])
    }
    reset()
    setDone('')
    setProblems([])
    const known: Record<string, string> = {}
    for (const field of editList) {
      if (field.type !== 'items') continue
      for (const item of readMatchingItems(variant.values[field.key])) {
        known[item.id] = item.label
      }
    }
    setNames(known)
    setStart(initial)
    setDraft(initial)
    setEditing(true)
  }

  function stop() {
    setEditing(false)
    setAsking(false)
    setProblems([])
    reset()
  }

  const changes = changedFields(editList, start, draft)

  function ask() {
    const found = editList.flatMap((field) => {
      const reason = fieldError(field, draft[field.key] ?? '')
      return reason ? [reason] : []
    })
    setProblems(found)
    if (found.length > 0) return
    if (changes.length === 0) return stop()
    setAsking(true)
  }

  async function confirm() {
    try {
      const answer = await save({ variantId: variant.id, body: buildPatchBody(changes) })
      setDone(answer.message || 'Saved.')
      stop()
    } catch {
      // Shown under the fields as `error`; the boxes stay open with what was typed.
      setAsking(false)
    }
  }

  const placed = new Set(COLUMNS.flat())
  const columns = COLUMNS.map((keys, index) => [
    ...keys.flatMap((key) => groups.filter(({ group }) => group.key === key)),
    ...(index === COLUMNS.length - 1
      ? groups.filter(({ group }) => !placed.has(group.key))
      : []),
  ]).filter((column) => column.length > 0)

  const actions = mayEdit ? (
    editing ? (
      <>
        <IconAction
          label="Save"
          accessibleLabel="Save stock and details"
          icon={CheckIcon}
          tone="primary"
          disabled={changes.length === 0}
          busy={isSaving}
          onClick={ask}
        />
        <IconAction
          label="Discard"
          accessibleLabel="Discard stock and details changes"
          icon={XIcon}
          tone="danger"
          disabled={isSaving}
          onClick={stop}
        />
      </>
    ) : (
      <IconAction
        label="Edit"
        accessibleLabel="Edit stock and details"
        icon={PencilIcon}
        onClick={begin}
      />
    )
  ) : undefined

  return (
    <DetailSection
      title="Stock & details"
      icon={LayersIcon}
      tinted
      compact
      flush
      titleExtra={header}
      actions={actions}
    >
      <div
        onKeyDown={(event) => {
          if (event.key === 'Escape' && editing && !asking && !isSaving) stop()
        }}
      >
        {done && (
          <p
            role="status"
            className="border-accent/40 bg-accent-tint text-accent m-0 border-b px-3 py-1.5 text-[0.78rem] font-semibold"
          >
            {done}
          </p>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          {columns.map((column, index) => (
            <div
              key={index}
              className="border-border flex min-w-0 flex-col gap-3 border-t px-3 py-2.5 first:border-t-0 md:border-t-0 md:border-l md:first:border-l-0 md:last:col-span-2 md:last:border-t md:last:border-l-0 lg:last:col-span-1 lg:last:border-t-0 lg:last:border-l"
            >
              {column.map(({ group: g, list }) => {
                const unneeded = g.key === 'pack' && skipPack
                const faded = unneeded && !editing && !showPack
                const Icon = GROUP_ICONS[g.key] ?? LayersIcon
                return (
                  <section key={g.key} aria-label={g.label}>
                    <h4 className="bg-accent-tint border-accent text-accent m-0 flex items-center gap-1.5 border-l-[3px] px-2 py-1 text-[0.8rem] font-bold">
                      <Icon width={14} height={14} />
                      {g.label}
                    </h4>
                    <div className="px-1 pt-1.5">
                      {(g.note || unneeded) && (
                        <p className="text-text-muted m-0 mb-2 text-[0.72rem] leading-snug">
                          {unneeded
                            ? 'Not needed for this product: its case is not split into packs.'
                            : g.note}
                        </p>
                      )}
                      {faded ? (
                        <button
                          type="button"
                          onClick={() => setShowPack(true)}
                          className="text-accent cursor-pointer border-none bg-transparent p-0 text-[0.74rem] font-semibold underline"
                        >
                          Show the pack fields
                        </button>
                      ) : (
                        <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2.5">
                          {list.map((field) => {
                            const fact = facts.get(field.key)
                            const boxed = editing && editable(field)
                            const wide = field.type === 'size' || field.type === 'items'
                            return (
                              <div
                                key={field.key}
                                className={`flex min-w-0 flex-col ${wide ? 'col-span-2' : ''}`}
                              >
                                <dt
                                  title={hoverText(field) || undefined}
                                  className="text-text-muted m-0 text-[0.66rem] font-semibold tracking-wide uppercase"
                                >
                                  {field.label}
                                  {boxed && field.unit && field.type !== 'money'
                                    ? ` (${field.unit})`
                                    : ''}
                                </dt>
                                {boxed ? (
                                  <dd className="m-0">
                                    <Box
                                      field={field}
                                      value={draft[field.key] ?? ''}
                                      selfId={variant.id}
                                      names={names}
                                      onNames={setNames}
                                      invalid={problems.some((p) =>
                                        p.startsWith(`${field.label}:`),
                                      )}
                                      onChange={(value) =>
                                        setDraft((now) => ({
                                          ...now,
                                          [field.key]: value,
                                        }))
                                      }
                                    />
                                  </dd>
                                ) : (
                                  <dd
                                    title={fact ? undefined : reasons.get(field.key)}
                                    className={`m-0 text-[0.84rem] leading-snug break-words ${fact ? 'text-text font-semibold' : 'text-text-muted text-[0.78rem] italic'}`}
                                  >
                                    {field.type === 'items'
                                      ? matchingText(variant.values[field.key])
                                      : fact
                                        ? fieldValue(field, fact)
                                        : 'Not set'}
                                    {fact && fact.source !== '' && (
                                      <span className="text-text-muted ml-1.5 text-[0.68rem] font-normal">
                                        · {sourceName(fact.source)}
                                      </span>
                                    )}
                                    {!editable(field) && field.editedIn === 'product' && (
                                      <span className="text-text-muted block text-[0.66rem] font-normal">
                                        Changed on the product page
                                      </span>
                                    )}
                                  </dd>
                                )}
                              </div>
                            )
                          })}
                        </dl>
                      )}
                    </div>
                  </section>
                )
              })}
            </div>
          ))}
        </div>
        {editing && (problems.length > 0 || error) && (
          <div className="border-border border-t px-3 py-2">
            {problems.map((problem) => (
              <p key={problem} role="alert" className="text-danger m-0 text-[0.76rem]">
                {problem}
              </p>
            ))}
            {error && (
              <p role="alert" className="text-danger m-0 text-[0.78rem]">
                {error}
              </p>
            )}
          </div>
        )}
      </div>
      {asking && (
        <ConfirmUpdateDialog
          title={`Update “${variant.title || variant.sku}”?`}
          change={{
            label: 'Stock & details',
            from: changes
              .map(({ field, from }) => `${field.label} ${draftText(field, from, names)}`)
              .join(' · '),
            to: changes
              .map(({ field, to }) => `${field.label} ${draftText(field, to, names)}`)
              .join(' · '),
          }}
          onConfirm={() => void confirm()}
          onCancel={() => setAsking(false)}
        />
      )}
    </DetailSection>
  )
}
