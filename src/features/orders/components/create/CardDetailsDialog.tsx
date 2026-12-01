import { useState, type FormEvent } from 'react'
import { Dialog } from '../../../../components/ui/Dialog.tsx'
import { AlertTriangleIcon, CreditCardIcon } from '../../../../components/ui/icons.tsx'
import {
  blankCardForm,
  cardSummary,
  formatCardNumber,
  formatExpiry,
  validateCard,
  type CardErrors,
  type CardForm,
  type CardSummary,
} from '../../utils/card.ts'
import { Field, PRIMARY_BUTTON, SECONDARY_BUTTON, TextInput } from './formParts.tsx'

const CARD_FORM_ID = 'order-card-form'

/**
 * The card window, opened by choosing **Payment pending**. The full number and the security
 * code live only in this window's state and are gone when it closes; it always opens empty.
 * The browser is asked not to remember them.
 */
export function CardDetailsDialog({
  onClose,
  onSave,
}: {
  onClose: () => void
  onSave: (card: CardSummary) => void
}) {
  const [form, setForm] = useState<CardForm>(blankCardForm)
  const [errors, setErrors] = useState<CardErrors>({})

  function update(field: keyof CardForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const problems = validateCard(form)
    setErrors(problems)
    if (Object.keys(problems).length === 0) onSave(cardSummary(form))
  }

  return (
    <Dialog
      role="dialog"
      title="Card details"
      icon={<CreditCardIcon width={20} height={20} />}
      closeButton
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>
            Cancel
          </button>
          <button type="submit" form={CARD_FORM_ID} className={PRIMARY_BUTTON}>
            Save card
          </button>
        </>
      }
    >
      <div className="bg-warning-bg text-text flex items-start gap-2 rounded-lg px-3 py-2.5 text-[0.8rem] leading-snug">
        <AlertTriangleIcon width={16} height={16} className="mt-px shrink-0" />
        <p className="m-0">
          This does not charge the card. These details are not saved or sent: the order is
          created as payment pending. Take the payment with your card payment provider.
        </p>
      </div>
      <form
        id={CARD_FORM_ID}
        onSubmit={submit}
        noValidate
        autoComplete="off"
        className="text-text grid grid-cols-2 gap-3"
      >
        <div className="col-span-2">
          <Field id="order-card-holder" label="Name on card" error={errors.holder}>
            <TextInput
              id="order-card-holder"
              value={form.holder}
              maxLength={100}
              error={errors.holder}
              onChange={(value) => update('holder', value)}
            />
          </Field>
        </div>
        <div className="col-span-2">
          <Field id="order-card-number" label="Card number" error={errors.number}>
            <TextInput
              id="order-card-number"
              value={form.number}
              inputMode="numeric"
              error={errors.number}
              onChange={(value) => update('number', formatCardNumber(value))}
            />
          </Field>
        </div>
        <Field id="order-card-expiry" label="Expiry date (MM/YY)" error={errors.expiry}>
          <TextInput
            id="order-card-expiry"
            value={form.expiry}
            inputMode="numeric"
            error={errors.expiry}
            onChange={(value) => update('expiry', formatExpiry(value))}
          />
        </Field>
        <Field id="order-card-cvv" label="Security code (CVV)" error={errors.cvv}>
          {/* Masked without `type="password"`, so no password manager offers to keep it. */}
          <div className="[&_input]:[-webkit-text-security:disc]">
            <TextInput
              id="order-card-cvv"
              value={form.cvv}
              inputMode="numeric"
              maxLength={4}
              error={errors.cvv}
              onChange={(value) => update('cvv', value.replace(/\D/g, ''))}
            />
          </div>
        </Field>
      </form>
    </Dialog>
  )
}
