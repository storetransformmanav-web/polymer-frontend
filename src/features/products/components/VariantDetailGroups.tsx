import { useState } from 'react'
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
import { ConfirmUpdateDialog } from './ConfirmUpdateDialog.tsx'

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

const editable = (field: DetailField) =>
  field.editable && field.editedIn === 'operations' && field.type !== 'items'

function Box({
  field,
  value,
  invalid,
  onChange,
}: {
  field: DetailField
  value: DraftValue
  invalid: boolean
  onChange: (value: DraftValue) => void
}) {
  const border = invalid ? ' border-danger' : ''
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

/**
 * **Stock & details, one panel per group** (the backend's groups, in its order, each with its note): the
 * values read as text, and — for people who may manage products — one **Edit** per group that turns that
 * group's fields into boxes. **Save** checks the backend's limits, asks first, and sends only the changed
 * fields of that group in one `PATCH` (`null` empties a field, so the Sage value shows again).
 */
export function VariantDetailGroups({
  productId,
  shop,
  variant,
  fields,
  canManage,
  sourceName,
}: {
  productId: string
  shop?: string
  variant: OperationsVariant
  fields: DetailFields
  canManage: boolean
  sourceName: (key: string) => string
}) {
  const { save, isSaving, error, reset } = useSaveVariantDetails(productId, shop)
  const [editing, setEditing] = useState<string | null>(null)
  const [start, setStart] = useState<Record<string, DraftValue>>({})
  const [draft, setDraft] = useState<Record<string, DraftValue>>({})
  const [problems, setProblems] = useState<string[]>([])
  const [asking, setAsking] = useState(false)
  const [done, setDone] = useState('')
  const [showPack, setShowPack] = useState(false)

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

  function begin(groupKey: string, list: DetailField[]) {
    const initial: Record<string, DraftValue> = {}
    for (const field of list.filter(editable)) {
      initial[field.key] = startDraft(field, variant.values[field.key])
    }
    reset()
    setDone('')
    setProblems([])
    setStart(initial)
    setDraft(initial)
    setEditing(groupKey)
  }

  function stop() {
    setEditing(null)
    setAsking(false)
    setProblems([])
    reset()
  }

  const group = groups.find(({ group: g }) => g.key === editing)
  const editList = group ? group.list.filter(editable) : []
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
      // Shown under the group as `error`; the boxes stay open with what was typed.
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

  return (
    <div>
      {done && (
        <p
          role="status"
          className="border-accent/40 bg-accent-tint text-accent m-0 mb-2 border px-3 py-1.5 text-[0.8rem] font-semibold"
        >
          {done}
        </p>
      )}
      <div className="grid grid-cols-1 items-start gap-2.5 md:grid-cols-2 lg:grid-cols-3">
        {columns.map((column, index) => (
          <div
            key={index}
            className="flex min-w-0 flex-col gap-2.5 md:last:col-span-2 lg:last:col-span-1"
          >
            {column.map(({ group: g, list }) => {
              const on = editing === g.key
              const faded = g.key === 'pack' && skipPack && !on && !showPack
              const unneeded = g.key === 'pack' && skipPack
              const mayEdit =
                canManage && fields.canEdit && list.some(editable) && editing === null
              return (
                <section
                  key={g.key}
                  aria-label={g.label}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && on && !asking && !isSaving) stop()
                  }}
                  className={`border-border-strong border ${unneeded && !on ? 'bg-bg' : 'bg-surface'}`}
                >
                  <div className="bg-accent-tint/60 border-border-strong flex min-h-8 items-center justify-between gap-2 border-b px-2.5 py-0.5">
                    <h4 className="text-accent m-0 flex items-center gap-1.5 text-[0.8rem] font-bold">
                      {(() => {
                        const Icon = GROUP_ICONS[g.key] ?? LayersIcon
                        return <Icon width={14} height={14} />
                      })()}
                      {g.label}
                    </h4>
                    <div className="flex items-center gap-1.5">
                      {mayEdit && !faded && (
                        <IconAction
                          label="Edit"
                          accessibleLabel={`Edit ${g.label}`}
                          icon={PencilIcon}
                          onClick={() => begin(g.key, list)}
                        />
                      )}
                      {on && (
                        <>
                          <IconAction
                            label="Save"
                            accessibleLabel={`Save ${g.label}`}
                            icon={CheckIcon}
                            tone="primary"
                            disabled={changes.length === 0}
                            busy={isSaving}
                            onClick={ask}
                          />
                          <IconAction
                            label="Discard"
                            accessibleLabel={`Discard ${g.label} changes`}
                            icon={XIcon}
                            tone="danger"
                            disabled={isSaving}
                            onClick={stop}
                          />
                        </>
                      )}
                    </div>
                  </div>
                  <div className="p-2.5">
                    {(g.note || unneeded) && (
                      <p className="text-text-muted m-0 mb-1.5 text-[0.72rem] leading-snug">
                        {unneeded &&
                          'Not needed here: this case is not split into packs. '}
                        {g.note}
                      </p>
                    )}
                    {faded ? (
                      <button
                        type="button"
                        onClick={() => setShowPack(true)}
                        className="text-accent cursor-pointer border-none bg-transparent p-0 text-[0.78rem] font-semibold underline"
                      >
                        Show the pack fields
                      </button>
                    ) : (
                      <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2">
                        {list.map((field) => {
                          const fact = facts.get(field.key)
                          const boxed = on && editable(field)
                          const wide = field.type === 'size' || field.type === 'items'
                          return (
                            <div
                              key={field.key}
                              className={`flex min-w-0 flex-col ${wide ? 'col-span-2' : ''}`}
                            >
                              <dt
                                title={hoverText(field) || undefined}
                                className="text-text-muted m-0 text-[0.66rem] font-medium tracking-wide uppercase"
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
                                    invalid={problems.some((p) =>
                                      p.startsWith(`${field.label}:`),
                                    )}
                                    onChange={(value) =>
                                      setDraft((now) => ({ ...now, [field.key]: value }))
                                    }
                                  />
                                </dd>
                              ) : (
                                <dd
                                  title={fact ? undefined : reasons.get(field.key)}
                                  className={`m-0 text-[0.8rem] leading-snug break-words ${fact ? 'text-text font-semibold' : 'text-text-muted'}`}
                                >
                                  {fieldValue(field, fact)}
                                  {fact && fact.source !== '' && (
                                    <span className="text-text-muted ml-1.5 text-[0.7rem] font-normal">
                                      · {sourceName(fact.source)}
                                    </span>
                                  )}
                                  {!editable(field) && field.editedIn === 'product' && (
                                    <span className="text-text-muted block text-[0.68rem] font-normal">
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
                    {on && (
                      <>
                        {problems.map((problem) => (
                          <p
                            key={problem}
                            role="alert"
                            className="text-danger m-0 mt-1 text-[0.76rem]"
                          >
                            {problem}
                          </p>
                        ))}
                        {error && (
                          <p role="alert" className="text-danger m-0 mt-1 text-[0.78rem]">
                            {error}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </section>
              )
            })}
          </div>
        ))}
      </div>
      {asking && group && (
        <ConfirmUpdateDialog
          title={`Update “${variant.title || variant.sku}”?`}
          change={{
            label: group.group.label,
            from: changes
              .map(({ field, from }) => `${field.label} ${draftText(field, from)}`)
              .join(' · '),
            to: changes
              .map(({ field, to }) => `${field.label} ${draftText(field, to)}`)
              .join(' · '),
          }}
          onConfirm={() => void confirm()}
          onCancel={() => setAsking(false)}
        />
      )}
    </div>
  )
}
