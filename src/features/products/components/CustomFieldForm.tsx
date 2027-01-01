import { useState } from 'react'
import { ListSelect } from '../../../components/ui/ListSelect.tsx'
import {
  CUSTOM_FIELD_NAME,
  CUSTOM_FIELD_VALUE_MAX,
  type CustomFieldAnswer,
  type ProductDetail,
} from '../../../lib/api/endpoints.ts'
import { MAX_TEXT } from '../../../lib/inputLimits.ts'
import type { ShopifyField } from '../../../lib/api/shopifyFields.ts'
import { useAddCustomField } from '../hooks/useAddCustomField.ts'
import type { SavedHandler } from '../hooks/useSectionEdit.ts'
import { ConfirmUpdateDialog } from './ConfirmUpdateDialog.tsx'
import { ChoiceOrValueField } from './edit/VariantMetafields.tsx'
import { validateMetafieldValue } from '../utils/metafieldValues.ts'
import { metafieldTypeLabel } from '../utils/metafields.ts'
import { EditField, FIELD_INPUT, FIELD_TEXTAREA, TEXT_BUTTON } from './edit/fields.tsx'

/**
 * **Add custom field** — two boxes, a Name (2–60 characters) and a Value (up to 5,000), and one
 * Save. `variantId` given = the field goes on that variant, left out = on the product itself
 * (`POST /products/{id}/custom-fields`). The backend chooses the namespace, key and type and sets
 * the field up in Shopify when it is new. The optional dropdown is a shortcut that fills the Name
 * with one of the store's fields. A refusal shows under the form, which stays open.
 */
export function CustomFieldForm({
  product,
  variantId = null,
  definitions = [],
  idPrefix,
  onSaved,
  onAdded,
  onClose,
}: {
  product: ProductDetail
  variantId?: string | null
  /** The store's fields for this place (product[] or variant[]), for the shortcut dropdown. */
  definitions?: ShopifyField[]
  idPrefix: string
  onSaved?: SavedHandler
  /** Called with the answer once the field is added (before the form closes). */
  onAdded?: (answer: CustomFieldAnswer, value: string) => void
  onClose: () => void
}) {
  const { add, isSaving, error, clearError } = useAddCustomField()
  const [name, setName] = useState('')
  const [value, setValue] = useState('')
  const [tried, setTried] = useState(false)
  const [asking, setAsking] = useState(false)

  const trimmed = name.trim()
  const nameProblem =
    trimmed.length < CUSTOM_FIELD_NAME.min
      ? `Enter a name of ${CUSTOM_FIELD_NAME.min} to ${CUSTOM_FIELD_NAME.max} characters`
      : trimmed.length > CUSTOM_FIELD_NAME.max
        ? `The name can be at most ${CUSTOM_FIELD_NAME.max} characters`
        : null
  // A name the store already has (chosen from the list, or typed the same) is that field: its
  // kind decides how the value is typed — a list needs a list, a number a number, a fixed set of
  // choices a dropdown — because the backend refuses a value that is not in the field's format.
  const known = definitions.find(
    (definition) => definition.name.trim().toLowerCase() === trimmed.toLowerCase(),
  )
  const kind = known?.type ?? ''
  const valueProblem =
    value.trim() === ''
      ? 'Enter a value'
      : value.length > CUSTOM_FIELD_VALUE_MAX
        ? `The value can be at most ${CUSTOM_FIELD_VALUE_MAX} characters`
        : kind
          ? validateMetafieldValue(kind, value)
          : null

  async function confirm() {
    setAsking(false)
    clearError()
    const answer = await add({
      productId: product.id,
      shop: product.shop?.key,
      variantId,
      name: trimmed,
      value,
    })
    if (!answer) return
    onSaved?.(answer.write, product, {})
    onAdded?.(answer, value)
    onClose()
  }

  return (
    <div className="border-border mt-4 rounded-xl border p-3.5">
      <p className="m-0 mb-3 text-[0.9rem] font-semibold">Add custom field</p>
      <div className="flex flex-col gap-3">
        {definitions.length > 0 && (
          <EditField id={`${idPrefix}-existing`} label="Use an existing detail">
            <ListSelect
              id={`${idPrefix}-existing`}
              label="Use an existing detail"
              large
              value=""
              options={[
                { value: '', label: 'Choose a detail' },
                ...definitions.map((d) => ({
                  value: `${d.namespace}.${d.key}`,
                  label: d.name,
                })),
              ]}
              onChange={(choice) => {
                const found = definitions.find(
                  (d) => `${d.namespace}.${d.key}` === choice,
                )
                if (found) setName(found.name.slice(0, CUSTOM_FIELD_NAME.max))
              }}
            />
          </EditField>
        )}
        <EditField
          id={`${idPrefix}-name`}
          label="Name"
          error={tried ? (nameProblem ?? undefined) : undefined}
          counter={{ value: trimmed.length, max: CUSTOM_FIELD_NAME.max }}
        >
          <input
            id={`${idPrefix}-name`}
            maxLength={MAX_TEXT}
            autoComplete="off"
            placeholder="e.g. Material"
            value={name}
            aria-invalid={tried && nameProblem ? true : undefined}
            onChange={(event) => setName(event.target.value)}
            className={FIELD_INPUT}
          />
        </EditField>
        {known && kind ? (
          <>
            <ChoiceOrValueField
              id={`${idPrefix}-value`}
              field={{
                key: `${idPrefix}-field`,
                variantId,
                namespace: known.namespace,
                metaKey: known.key,
                type: kind,
                value,
                isNew: true,
                removed: false,
              }}
              definition={known}
              error={tried ? (valueProblem ?? undefined) : undefined}
              onChange={setValue}
            />
            <p className="text-text-muted m-0 text-[0.74rem]">
              “{known.name}” already exists in the store as {metafieldTypeLabel(kind)}.
            </p>
          </>
        ) : (
          <EditField
            id={`${idPrefix}-value`}
            label="Value"
            error={tried ? (valueProblem ?? undefined) : undefined}
            counter={{ value: value.length, max: CUSTOM_FIELD_VALUE_MAX }}
          >
            <textarea
              id={`${idPrefix}-value`}
              rows={3}
              placeholder="e.g. Recycled PET"
              value={value}
              aria-invalid={tried && valueProblem ? true : undefined}
              onChange={(event) => setValue(event.target.value)}
              className={FIELD_TEXTAREA}
            />
          </EditField>
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger mt-2 mb-0 text-[0.8rem]">
          {error}
        </p>
      )}
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          disabled={isSaving}
          className="bg-accent text-accent-contrast hover:bg-accent-hover h-9 cursor-pointer rounded-lg px-4 text-[0.82rem] font-semibold disabled:opacity-50"
          onClick={() => {
            setTried(true)
            if (!nameProblem && !valueProblem) setAsking(true)
          }}
        >
          {isSaving ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          className={TEXT_BUTTON}
          onClick={onClose}
          disabled={isSaving}
        >
          Cancel
        </button>
      </div>
      {asking && (
        <ConfirmUpdateDialog
          title={`Update “${product.title}”?`}
          change={{ label: trimmed, from: '—', to: value }}
          note={
            variantId
              ? 'The field is added to this variant.'
              : 'The field is added to the product.'
          }
          onConfirm={() => void confirm()}
          onCancel={() => setAsking(false)}
        />
      )}
    </div>
  )
}
