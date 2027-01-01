import { useState, type ReactNode } from 'react'
import { Badge } from '../../../../components/ui/Badge.tsx'
import { ListSelect } from '../../../../components/ui/ListSelect.tsx'
import { TrashIcon, XIcon } from '../../../../components/ui/icons.tsx'
import { findShopifyField, type ShopifyField } from '../../../../lib/api/shopifyFields.ts'
import { LIMITS, type MetafieldEditDraft } from '../../utils/editDraft.ts'
import { fieldFromDefinition } from '../../utils/variantMetafields.ts'
import { metafieldName, metafieldTypeLabel } from '../../utils/metafields.ts'
import { EditField, ICON_BUTTON, TEXT_BUTTON } from './fields.tsx'
import { MetafieldValueField } from './MetafieldValueField.tsx'

/** The value box: a dropdown when the store's field has a fixed list of choices, else by type. */
export function ChoiceOrValueField({
  id,
  field,
  definition,
  error,
  onChange,
}: {
  id: string
  field: MetafieldEditDraft
  definition: ShopifyField | undefined
  error?: string
  onChange: (value: string) => void
}) {
  const choices = definition?.choices ?? []
  if (choices.length > 0 && !field.type.startsWith('list.')) {
    const options = [
      { value: '', label: 'Choose a value' },
      ...(field.value && !choices.includes(field.value)
        ? [{ value: field.value, label: field.value }]
        : []),
      ...choices.map((choice) => ({ value: choice, label: choice })),
    ]
    return (
      <EditField id={id} label="Value" error={error}>
        <ListSelect
          id={id}
          label="Value"
          large
          invalid={Boolean(error)}
          value={field.value}
          options={options}
          onChange={onChange}
        />
      </EditField>
    )
  }
  return (
    <MetafieldValueField
      id={id}
      type={field.type}
      value={field.value}
      error={error}
      maxLength={LIMITS.metafieldValue}
      onChange={onChange}
    />
  )
}

/**
 * A variant's **Metafields** section, like Shopify's: the variant's custom fields with their names
 * (from the store's variant fields), each editable and removable, and an **Add a metafield**
 * dropdown of the store's variant fields the variant does not have yet. It edits a list of
 * drafts and knows nothing about where they are kept: the Edit Variant page passes the variant's
 * share of the product draft, the New variant window the new variant's own list.
 */
export function VariantMetafields({
  idPrefix,
  fields,
  definitions,
  loading,
  variantId,
  errorAt,
  onUpdate,
  onDrop,
  onAdd,
  renderCustom,
}: {
  idPrefix: string
  fields: MetafieldEditDraft[]
  definitions: ShopifyField[]
  loading: boolean
  variantId: string | null
  errorAt: (field: MetafieldEditDraft, name: string) => string | undefined
  onUpdate: (key: string, patch: Partial<MetafieldEditDraft>) => void
  onDrop: (key: string) => void
  onAdd: (field: MetafieldEditDraft) => void
  /**
   * When given, "Add custom field" (name + value, saved at once with `POST …/custom-fields`) is
   * offered in place of the dropdown: it draws the form, and calls `close` when it is done.
   */
  renderCustom?: (close: () => void) => ReactNode
}) {
  const [adding, setAdding] = useState(false)
  const used = new Set(fields.map((field) => `${field.namespace}.${field.metaKey}`))
  const available = definitions.filter(
    (definition) => !used.has(`${definition.namespace}.${definition.key}`),
  )

  return (
    <div className="flex flex-col gap-3">
      {fields.length === 0 && (
        <p className="text-text-muted m-0 text-[0.82rem]">
          This variant has no metafields yet.
        </p>
      )}

      <ul aria-label="Variant metafields" className="flex flex-col gap-2.5">
        {fields.map((field) => {
          const definition = findShopifyField(definitions, field.namespace, field.metaKey)
          const label = definition?.name || metafieldName(field.namespace, field.metaKey)
          const prefix = `${idPrefix}-${field.key}`
          return (
            <li
              key={field.key}
              className={`border-border rounded-xl border p-3 ${field.removed ? 'opacity-60' : ''}`}
            >
              <div className="mb-2.5 flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p
                    className={`m-0 truncate text-[0.88rem] font-semibold ${field.removed ? 'line-through' : ''}`}
                  >
                    {label}
                  </p>
                  <p className="text-text-muted m-0 truncate text-[0.72rem]">
                    {field.namespace}.{field.metaKey} · {metafieldTypeLabel(field.type)}
                  </p>
                </div>
                {field.isNew ? (
                  <button
                    type="button"
                    aria-label={`Discard the new metafield ${label}`}
                    onClick={() => onDrop(field.key)}
                    className={`${ICON_BUTTON} hover:text-danger`}
                  >
                    <XIcon width={16} height={16} />
                  </button>
                ) : field.removed ? (
                  <>
                    <Badge tone="danger">Will be deleted</Badge>
                    <button
                      type="button"
                      className={TEXT_BUTTON}
                      onClick={() => onUpdate(field.key, { removed: false })}
                    >
                      Undo
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    aria-label={`Remove ${label}`}
                    onClick={() => onUpdate(field.key, { removed: true })}
                    className={`${ICON_BUTTON} hover:text-danger`}
                  >
                    <TrashIcon width={16} height={16} />
                  </button>
                )}
              </div>
              {!field.removed && (
                <ChoiceOrValueField
                  id={`${prefix}-value`}
                  field={field}
                  definition={definition}
                  error={errorAt(field, 'value')}
                  onChange={(value) => onUpdate(field.key, { value })}
                />
              )}
            </li>
          )
        })}
      </ul>

      {renderCustom ? (
        adding ? (
          renderCustom(() => setAdding(false))
        ) : (
          <div>
            <button type="button" className={TEXT_BUTTON} onClick={() => setAdding(true)}>
              + Add custom field
            </button>
          </div>
        )
      ) : available.length > 0 ? (
        <div className="max-w-sm">
          <ListSelect
            id={`${idPrefix}-add`}
            label="Add a metafield"
            large
            value=""
            options={[
              { value: '', label: 'Add a metafield…' },
              ...available.map((definition) => ({
                value: `${definition.namespace}.${definition.key}`,
                label: definition.name,
              })),
            ]}
            onChange={(choice) => {
              const definition = available.find(
                (candidate) => `${candidate.namespace}.${candidate.key}` === choice,
              )
              if (definition) onAdd(fieldFromDefinition(definition, variantId))
            }}
          />
        </div>
      ) : (
        <p className="text-text-muted m-0 text-[0.78rem]">
          {loading
            ? 'Loading the store’s variant fields…'
            : definitions.length === 0
              ? 'The store has no variant metafields to add.'
              : 'Every variant metafield of the store is already on this variant.'}
        </p>
      )}
    </div>
  )
}
