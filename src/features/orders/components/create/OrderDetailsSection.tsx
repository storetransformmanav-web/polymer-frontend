import { useMemo, useState } from 'react'
import { useAppSelector } from '../../../../app/store/hooks.ts'
import { SelectField, type SelectOption } from '../../../../components/ui/SelectField.tsx'
import { ORDER_PAYMENT_STATUSES } from '../../../../lib/api/endpoints.ts'
import {
  FIELD,
  PAYMENT_LABELS,
  type OrderDraft,
  type OrderErrors,
} from '../../utils/orderDraft.ts'
import { mergeTags, TagsInput, useStoreTags } from '../../../products/index.ts'
import { ChipsInput, Field, FormSection } from './formParts.tsx'

const PAYMENT_OPTIONS: SelectOption[] = [
  { value: '', label: 'Select payment status' },
  ...ORDER_PAYMENT_STATUSES.map((status) => ({
    value: status,
    label: PAYMENT_LABELS[status],
  })),
]

/**
 * "ORDER": the store the order is made in, the payment status, and the discount codes and tags
 * (the Tags box lists every tag there is and narrows as you type). A status left unchosen is sent
 * as pending, so nothing is marked paid by mistake. No card details are asked for: the create API
 * charges nothing, and a card number typed into this page would put it in PCI DSS scope.
 * Changing the store drops the store products already picked (they belong to the old one), so
 * the view does that in `update`.
 */
export function OrderDetailsSection({
  draft,
  errors,
  update,
  storeOptions,
}: {
  draft: OrderDraft
  errors: OrderErrors
  update: (patch: Partial<OrderDraft>) => void
  storeOptions: SelectOption[]
}) {
  // Every tag the store has (`GET /access/tags`, asked once the Tags box is focused) and the
  // ones seen on the orders loaded so far — so the box still works if the call is refused.
  const [tagsWanted, setTagsWanted] = useState(false)
  const { tags: storeTags } = useStoreTags(draft.shop ? [draft.shop] : [], {
    enabled: tagsWanted,
  })
  const seenTags = useAppSelector((state) => state.orders.facets.tags)
  const knownTags = useMemo(() => mergeTags(storeTags, seenTags), [storeTags, seenTags])

  return (
    <FormSection title="Order">
      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <SelectField
            id={FIELD.shop}
            label="Store"
            value={draft.shop}
            options={storeOptions}
            onChange={(shop) => update({ shop })}
          />
          {errors[FIELD.shop] && (
            <p role="alert" className="text-danger text-[0.78rem]">
              {errors[FIELD.shop]}
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <SelectField
            id="order-payment-status"
            label="Payment status"
            value={draft.paymentStatus}
            options={PAYMENT_OPTIONS}
            onChange={(value) =>
              update({ paymentStatus: value as OrderDraft['paymentStatus'] })
            }
          />
        </div>
      </div>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Field
          id={FIELD.discountCodes}
          label="Discount codes"
          error={errors[FIELD.discountCodes]}
          hint="Codes that already exist in the store. Enter or a comma adds one."
        >
          <ChipsInput
            id={FIELD.discountCodes}
            values={draft.discountCodes}
            onChange={(discountCodes) => update({ discountCodes })}
            placeholder="e.g. WELCOME10"
            error={errors[FIELD.discountCodes]}
            removeLabel="Remove code"
          />
        </Field>
        <Field
          id={FIELD.tags}
          label="Tags"
          error={errors[FIELD.tags]}
          hint="Click the box to see every tag, or type to search. Enter adds a new one."
        >
          <TagsInput
            id={FIELD.tags}
            ariaLabel="Tags"
            listLabel="Chosen tags"
            removeLabel={(tag) => `Remove tag ${tag}`}
            placeholder="Search tags…"
            tags={draft.tags}
            onChange={(tags) => update({ tags })}
            suggestions={knownTags}
            suggestAll
            onActivate={() => setTagsWanted(true)}
          />
        </Field>
      </div>
    </FormSection>
  )
}
