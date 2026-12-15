import { useState, type ReactNode } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { InfoIcon } from '../../../components/ui/icons.tsx'
import { useAccess } from '../../../hooks/useAccess.ts'
import type { OrderListItem } from '../../../lib/api/endpoints.ts'
import { MAX_LONG_TEXT, MAX_TEXT } from '../../../lib/inputLimits.ts'
import { useOrderStatusChange } from '../hooks/useOrderStatusChange.ts'
import { humanize, orderLabel } from '../utils/format.ts'
import {
  STATUS_FIELD_NAMES,
  statusAction,
  statusChangeBody,
  type StatusDetails,
  type StatusField,
} from '../utils/statusChange.ts'

/** Shopify's reasons for cancelling an order and for holding its fulfillment. */
const CANCEL_REASONS = ['customer', 'inventory', 'fraud', 'declined', 'staff', 'other']
const HOLD_REASONS = [
  'awaiting_payment',
  'inventory_out_of_stock',
  'incorrect_address',
  'high_risk_of_fraud',
  'unknown_delivery_date',
  'awaiting_return_items',
  'other',
]

const FIELD =
  'border-border bg-surface text-text focus:border-accent rounded-lg border px-3 py-2 text-[0.85rem] font-normal outline-none'
const BUTTON =
  'cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:opacity-50'

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="text-text flex flex-col gap-1 text-[0.8rem] font-semibold">
      <span>{label}</span>
      {children}
    </label>
  )
}

function Tick({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="text-text flex items-center gap-2 text-[0.82rem]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="accent-accent h-4 w-4"
      />
      {label}
    </label>
  )
}

/**
 * Asks before a status is changed, with what that change takes (a cancel's reason and refund, a
 * fulfillment's tracking…). Only "Yes, update" sends the request; a refusal shows the backend's
 * message here and the question stays open.
 */
export function OrderStatusDialog({
  order,
  field,
  value,
  onClose,
  onDone,
}: {
  order: OrderListItem
  field: StatusField
  value: string
  onClose: () => void
  /** The backend confirmed it: its message and warnings. */
  onDone: (message: string) => void
}) {
  const action = value.toLowerCase()
  const cancelling = field === 'order' && action === 'cancelled'
  const holding = field === 'fulfillment' && action === 'on_hold'
  const fulfilling = field === 'fulfillment' && action === 'fulfilled'
  const paying = field === 'payment' && action === 'paid'
  const canRefund = useAccess('refunds').canManage
  const { change, isChanging, error } = useOrderStatusChange(order)
  const [refused, setRefused] = useState('')
  const [details, setDetails] = useState<StatusDetails>({
    reason: holding ? 'other' : 'customer',
    note: '',
    refund: false,
    restock: true,
    notify: false,
    paymentMethod: '',
    trackingNumber: '',
    trackingCompany: '',
    trackingUrl: '',
  })
  const set = (next: Partial<StatusDetails>) =>
    setDetails((current) => ({ ...current, ...next }))

  async function confirm() {
    setRefused('')
    try {
      const answer = await change(statusChangeBody(field, value, details))
      if (answer.applied === false) {
        setRefused(answer.message || 'The order was not changed.')
        return
      }
      onDone([answer.message || 'Order updated.', ...(answer.warnings ?? [])].join(' '))
    } catch {
      // The message is shown below (`error`); the question stays open.
    }
  }

  const title = `${statusAction(field, value).label}: order ${orderLabel(order)}?`
  const message = error ?? refused

  return (
    <Dialog
      title={title}
      banded
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <InfoIcon width={18} height={18} />
        </span>
      }
      subtitle={`${STATUS_FIELD_NAMES[field]} · also changed in Shopify`}
      onClose={onClose}
      closeDisabled={isChanging}
      footer={
        <>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            disabled={isChanging}
            className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
          >
            Keep as it is
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={isChanging}
            className={`${BUTTON} border-transparent ${
              cancelling || action === 'voided'
                ? 'bg-danger text-white hover:opacity-90'
                : 'bg-accent text-accent-contrast hover:bg-accent-hover'
            }`}
          >
            {isChanging ? 'Updating…' : 'Yes, update'}
          </button>
        </>
      }
    >
      <p className="m-0">Are you sure you want to update this order?</p>

      {(cancelling || holding) && (
        <Labelled label="Reason">
          <select
            value={details.reason}
            disabled={isChanging}
            onChange={(event) => set({ reason: event.target.value })}
            className={FIELD}
          >
            {(cancelling ? CANCEL_REASONS : HOLD_REASONS).map((reason) => (
              <option key={reason} value={reason}>
                {humanize(reason)}
              </option>
            ))}
          </select>
        </Labelled>
      )}

      {cancelling && (
        <div className="flex flex-col gap-2">
          {canRefund && (
            <Tick
              label="Refund the payment"
              checked={details.refund}
              onChange={(refund) => set({ refund })}
            />
          )}
          <Tick
            label="Restock the items"
            checked={details.restock}
            onChange={(restock) => set({ restock })}
          />
        </div>
      )}

      {paying && (
        <Labelled label="Payment method (optional)">
          <input
            type="text"
            maxLength={MAX_TEXT}
            placeholder="For example: Bank Transfer"
            value={details.paymentMethod}
            disabled={isChanging}
            onChange={(event) => set({ paymentMethod: event.target.value })}
            className={FIELD}
          />
        </Labelled>
      )}

      {fulfilling && (
        <>
          <Labelled label="Tracking number (optional)">
            <input
              type="text"
              maxLength={MAX_TEXT}
              value={details.trackingNumber}
              disabled={isChanging}
              onChange={(event) => set({ trackingNumber: event.target.value })}
              className={FIELD}
            />
          </Labelled>
          <Labelled label="Tracking company (optional)">
            <input
              type="text"
              maxLength={MAX_TEXT}
              value={details.trackingCompany}
              disabled={isChanging}
              onChange={(event) => set({ trackingCompany: event.target.value })}
              className={FIELD}
            />
          </Labelled>
          <Labelled label="Tracking link (optional)">
            <input
              type="url"
              maxLength={MAX_TEXT}
              value={details.trackingUrl}
              disabled={isChanging}
              onChange={(event) => set({ trackingUrl: event.target.value })}
              className={FIELD}
            />
          </Labelled>
        </>
      )}

      {cancelling && (
        <Labelled label="Staff note (optional)">
          <textarea
            rows={2}
            maxLength={MAX_LONG_TEXT}
            value={details.note}
            disabled={isChanging}
            onChange={(event) => set({ note: event.target.value })}
            className={FIELD}
          />
        </Labelled>
      )}

      {(cancelling || fulfilling) && (
        <Tick
          label={fulfilling ? 'Email the shipping confirmation' : 'Email the customer'}
          checked={details.notify}
          onChange={(notify) => set({ notify })}
        />
      )}

      {message && <FormMessage tone="error">{message}</FormMessage>}
    </Dialog>
  )
}
