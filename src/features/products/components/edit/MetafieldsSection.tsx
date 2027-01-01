import { Badge } from '../../../../components/ui/Badge.tsx'
import { TrashIcon } from '../../../../components/ui/icons.tsx'
import { findShopifyField } from '../../../../lib/api/shopifyFields.ts'
import { useShopifyFields } from '../../hooks/useShopifyFields.ts'
import { type MetafieldEditDraft } from '../../utils/editDraft.ts'
import { metafieldName, metafieldTypeLabel } from '../../utils/metafields.ts'
import { ICON_BUTTON, TEXT_BUTTON, type SectionProps } from './fields.tsx'
import { ChoiceOrValueField } from './VariantMetafields.tsx'

/**
 * The product's metafields, being edited: every existing detail (the product's and each
 * variant's) can have its value changed or be removed. The description sections and the SEO title /
 * description are not here — they have their own editors. A new custom field is added with the
 * tab's **Add custom field** button (name and value, `POST /products/{id}/custom-fields`), which
 * is immediate and not part of this edit's Save. A kind (type) cannot be changed on an existing
 * detail. Only what changed is sent.
 */
export function MetafieldsSection({ product, draft, errors, onChange }: SectionProps) {
  const shopifyFields = useShopifyFields(product.shop?.key ?? undefined, true)

  const variantName = (id: string | null) => {
    if (!id) return 'Whole product'
    const variant = product.variants.find((candidate) => candidate.id === id)
    return `Variant: ${variant?.title?.trim() || variant?.sku || 'Variant'}`
  }

  const update = (index: number, patch: Partial<MetafieldEditDraft>) =>
    onChange({
      metafields: draft.metafields.map((field, i) =>
        i === index ? { ...field, ...patch } : field,
      ),
    })

  return (
    <div className="flex flex-col gap-3">
      <p className="text-text-muted text-[0.82rem] leading-snug">
        Change a value or remove a detail. To add a new one, use Add custom field. The
        description sections and the SEO title and description are edited in their own
        cards.
      </p>

      {errors.metafields && (
        <p role="alert" className="text-danger text-[0.82rem] font-medium">
          {errors.metafields}
        </p>
      )}

      <ul aria-label="Metafields" className="flex flex-col gap-2.5">
        {draft.metafields.map((field, index) => {
          const at = (name: string) => errors[`metafields.${index}.${name}`]
          const prefix = `metafield-${field.key}`
          const hasError = Object.keys(errors).some((key) =>
            key.startsWith(`metafields.${index}.`),
          )
          const definition = findShopifyField(
            field.variantId ? shopifyFields.fields.variant : shopifyFields.fields.product,
            field.namespace,
            field.metaKey,
          )
          const label = definition?.name || metafieldName(field.namespace, field.metaKey)

          return (
            <li
              key={field.key}
              className={`rounded-xl border p-3.5 ${hasError ? 'border-danger' : 'border-border'} ${
                field.removed ? 'opacity-60' : ''
              }`}
            >
              <div className="mb-3 flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-[0.9rem] font-semibold ${field.removed ? 'line-through' : ''}`}
                  >
                    {label}
                  </p>
                  <p className="text-text-muted truncate text-[0.74rem]">
                    {variantName(field.variantId)} · {metafieldTypeLabel(field.type)} ·{' '}
                    {field.namespace}.{field.metaKey}
                  </p>
                </div>
                {field.removed ? (
                  <>
                    <Badge tone="danger">Will be deleted</Badge>
                    <button
                      type="button"
                      className={TEXT_BUTTON}
                      onClick={() => update(index, { removed: false })}
                    >
                      Undo
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    aria-label={`Remove ${label}`}
                    onClick={() => update(index, { removed: true })}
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
                  error={at('value')}
                  onChange={(value) => update(index, { value })}
                />
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
