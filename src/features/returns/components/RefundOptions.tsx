import { RadioChoice } from '../../../components/ui/RadioChoice.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import type { RefundTarget } from '../../../lib/api/returns.ts'
import { readMoney, type DeliveryChoice } from '../utils/drafts.ts'
import { TextField } from './shared.tsx'

/** The delivery charge: not refunded, all of it, or part of it. */
export function DeliveryRefundFields({
  choice,
  amount,
  disabled = false,
  onChoice,
  onAmount,
}: {
  choice: DeliveryChoice
  amount: string
  disabled?: boolean
  onChoice: (choice: DeliveryChoice) => void
  onAmount: (amount: string) => void
}) {
  const typed = readMoney(amount)
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <SelectField
        id="refund-delivery"
        label="Delivery charge"
        disabled={disabled}
        value={choice}
        options={[
          { value: 'none', label: 'Don’t refund delivery' },
          { value: 'full', label: 'Refund all of the delivery' },
          { value: 'amount', label: 'Refund part of the delivery' },
        ]}
        onChange={(value) => onChoice(value as DeliveryChoice)}
      />
      {choice === 'amount' && !disabled && (
        <TextField
          label="Delivery amount (£)"
          inputMode="decimal"
          placeholder="0.00"
          maxLength={10}
          value={amount}
          problem={
            typed.problem ??
            (typed.value === 0 ? 'The amount must be more than 0.' : null)
          }
          onChange={onAmount}
        />
      )}
    </div>
  )
}

/** Where the money goes. */
export function RefundTargetFields({
  value,
  paymentName,
  onChange,
}: {
  value: RefundTarget
  /** How the order was paid ("Shopify Payments"), when it is known. */
  paymentName?: string | null
  onChange: (value: RefundTarget) => void
}) {
  return (
    <fieldset className="m-0 flex flex-col border-none p-0">
      <legend className="sr-only">Refund to</legend>
      <RadioChoice
        name="refund-to"
        value="original_payment"
        checked={value === 'original_payment'}
        onSelect={() => onChange('original_payment')}
      >
        Original payment{paymentName ? ` (${paymentName})` : ''}
      </RadioChoice>
      <RadioChoice
        name="refund-to"
        value="store_credit"
        checked={value === 'store_credit'}
        onSelect={() => onChange('store_credit')}
      >
        Store credit (only if switched on in Shopify)
      </RadioChoice>
    </fieldset>
  )
}
