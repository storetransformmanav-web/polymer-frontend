import { useState } from 'react'
import { CheckField } from '../../../components/ui/CheckField.tsx'
import { api } from '../../../lib/api/endpoints.ts'
import type { RefundBody } from '../../../lib/api/returns.ts'
import { useCalculation } from '../hooks/useReturnQueries.ts'
import { successText, useReturnWrite } from '../hooks/useReturnWrite.ts'
import {
  buildRefundBody,
  buildRefundCalculation,
  emptyRefundDraft,
  overrideProblem,
  readMoney,
  type RefundDraft,
  type RefundLineDraft,
} from '../utils/drafts.ts'
import { money, newIdempotencyKey, outcomeUnknown } from '../utils/format.ts'
import { DeliveryRefundFields, RefundTargetFields } from './RefundOptions.tsx'
import {
  ActionDialog,
  BackLink,
  Columns,
  Figures,
  FromShopify,
  ItemName,
  Panel,
  PRIMARY,
  QuantityStepper,
  ROW,
  ScrollTable,
  TD,
  TextField,
  TH,
} from './shared.tsx'

/** An order line that could be refunded (the order page's items). */
export interface RefundableLine {
  /** The order line's id — the API's `line_item_id`. */
  id: string
  title: string
  variantTitle: string | null
  sku: string | null
  imageUrl: string | null
  price: string | null
  /** The most that can be chosen. */
  quantity: number
  /** Units not shipped yet: refunding them cancels them and puts them back in stock. */
  unshipped: number
}

/**
 * **Refund** without a return: unshipped items, the delivery charge, or a goodwill amount. The
 * figures are Shopify's. Sending it asks first, and carries an `Idempotency-Key` — a new value
 * for each confirmed click.
 */
export function RefundView({
  order,
  shop,
  currency,
  lines,
  shippingCharged,
  paymentName,
  onCancel,
  onDone,
  onChanged,
}: {
  order: string
  shop: string | null
  currency: string | null
  lines: RefundableLine[]
  shippingCharged: string | null
  paymentName?: string | null
  onCancel: () => void
  onDone: (message: string) => void
  onChanged?: () => void
}) {
  const [draft, setDraft] = useState<RefundDraft>(emptyRefundDraft)
  const [confirming, setConfirming] = useState(false)
  const write = useReturnWrite(onChanged)
  // After an unclear outcome nothing more is sent from this form (see the note in the window).
  const [locked, setLocked] = useState(false)
  const change = (changes: Partial<RefundDraft>) =>
    setDraft((current) => ({ ...current, ...changes }))

  const calculationBody = buildRefundCalculation(draft)
  const calculation = useCalculation(
    `refund:${order}`,
    calculationBody,
    (body: RefundBody) => api.returns.calculateRefund(order, shop, body),
  )
  const figures = calculation.figures
  const unit = figures?.currency ?? currency
  const typed = readMoney(draft.amount).value
  const ceiling = figures?.total ?? figures?.maximum ?? null
  const amountProblem = overrideProblem(draft.amount, calculationBody ? ceiling : null)
  const body = buildRefundBody(draft)
  // With items or delivery chosen, Shopify's figures must be for exactly that choice.
  const figuresReady = !calculationBody || calculation.isCurrent
  const ready = Boolean(body) && !amountProblem && figuresReady && !locked
  const amount = typed ?? (calculationBody ? (figures?.total ?? null) : null)
  const amountText = amount === null ? '' : ` ${money(amount, unit)}`

  async function refund() {
    if (!body || !ready) return
    // A new key for each confirmed click.
    const idempotencyKey = newIdempotencyKey()
    let failure: unknown = null
    const result = await write.run(async () => {
      try {
        return await api.returns.refund(order, shop, body, idempotencyKey)
      } catch (error) {
        failure = error
        throw error
      }
    })
    if (!result) {
      if (failure && outcomeUnknown(failure)) setLocked(true)
      return
    }
    setConfirming(false)
    onDone(successText(result, 'Refunded in Shopify.'))
  }

  const lineOf = (id: string, unshipped: number): RefundLineDraft =>
    draft.lines[id] ?? { quantity: 0, restock: unshipped > 0 }
  const changeLine = (id: string, unshipped: number, changes: Partial<RefundLineDraft>) =>
    setDraft((current) => ({
      ...current,
      lines: {
        ...current.lines,
        [id]: {
          ...(current.lines[id] ?? { quantity: 0, restock: unshipped > 0 }),
          ...changes,
        },
      },
    }))

  return (
    <div className="flex flex-col gap-2.5">
      <BackLink onClick={onCancel} />
      <Columns>
        <Panel
          title="Refund items"
          aside={
            <CheckField
              label="Refund everything"
              checked={draft.full}
              onChange={(full) => change({ full })}
            />
          }
        >
          <p className="text-text-muted m-0 text-[0.78rem]">
            For goods that aren’t coming back: items not shipped yet, delivery, or
            goodwill. If goods are coming back, use <b>Return</b> instead.
          </p>
          {draft.full ? (
            <p className="m-0 text-[0.84rem]">
              Shopify refunds everything that can still be refunded on this order.
            </p>
          ) : (
            <>
              {lines.length === 0 ? (
                <p className="text-text-muted m-0 text-[0.82rem]">
                  There are no items left to refund.
                </p>
              ) : (
                <ScrollTable>
                  <thead>
                    <tr>
                      <th className={TH}>Item</th>
                      <th className={`${TH} text-right`}>On order</th>
                      <th className={TH}>Refund</th>
                      <th className={TH}>Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line) => {
                      const chosen = lineOf(line.id, line.unshipped)
                      return (
                        <tr key={line.id} className={ROW}>
                          <td className={TD}>
                            <ItemName
                              title={line.title}
                              variant={line.variantTitle}
                              sku={line.sku}
                              extra={
                                <span className="text-text-muted text-[0.74rem]">
                                  {line.price !== null &&
                                    `${money(Number(line.price), currency)} each`}
                                  {line.unshipped > 0 &&
                                    ` · ${line.unshipped} not shipped`}
                                </span>
                              }
                            />
                          </td>
                          <td className={`${TD} text-right tabular-nums`}>
                            {line.quantity}
                          </td>
                          <td className={TD}>
                            <QuantityStepper
                              label={line.title}
                              value={chosen.quantity}
                              max={line.quantity}
                              onChange={(quantity) =>
                                changeLine(line.id, line.unshipped, { quantity })
                              }
                            />
                          </td>
                          <td className={TD}>
                            {chosen.quantity > 0 ? (
                              <CheckField
                                label="Restock"
                                checked={chosen.restock}
                                onChange={(restock) =>
                                  changeLine(line.id, line.unshipped, { restock })
                                }
                              />
                            ) : (
                              <span className="text-text-muted">—</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </ScrollTable>
              )}
              <DeliveryRefundFields
                choice={draft.delivery}
                amount={draft.deliveryAmount}
                onChoice={(delivery) => change({ delivery })}
                onAmount={(deliveryAmount) => change({ deliveryAmount })}
              />
              {shippingCharged !== null && (
                <p className="text-text-muted m-0 text-[0.76rem]">
                  Delivery charged on this order:{' '}
                  {money(Number(shippingCharged), currency)}
                </p>
              )}
            </>
          )}
        </Panel>

        <Panel title="Refund" badge={<FromShopify />}>
          <Figures
            calculation={calculation}
            totalLabel="Refund"
            currency={currency}
            empty="Choose items or delivery to see Shopify’s figures, or type a goodwill amount."
          />
          <TextField
            label={
              calculationBody
                ? 'Refund a different amount (£, optional)'
                : 'Goodwill amount (£)'
            }
            inputMode="decimal"
            placeholder={calculationBody ? 'Shopify’s figure' : '0.00'}
            maxLength={10}
            value={draft.amount}
            problem={amountProblem}
            onChange={(value) => change({ amount: value })}
          />
          <RefundTargetFields
            value={draft.refundTo}
            paymentName={paymentName}
            onChange={(refundTo) => change({ refundTo })}
          />
          <TextField
            label="Note (optional)"
            maxLength={500}
            value={draft.note}
            onChange={(note) => change({ note })}
          />
          <CheckField
            label="Send the customer Shopify’s refund email"
            checked={draft.notify}
            onChange={(notify) => change({ notify })}
          />
          <button
            type="button"
            className={`${PRIMARY} h-10 w-full`}
            disabled={!ready}
            onClick={() => {
              write.reset()
              setConfirming(true)
            }}
          >
            Refund{ready ? amountText : ''}
          </button>
          <p className="text-text-muted m-0 text-[0.76rem]">
            On an unpaid account order nothing is paid back: Shopify lowers what the
            customer owes.
          </p>
          {locked && !confirming && write.error && (
            <p role="alert" className="text-danger m-0 text-[0.8rem]">
              {write.error} Close this form, then refresh from Shopify.
            </p>
          )}
        </Panel>
      </Columns>

      {confirming && (
        <ActionDialog
          title="Refund this order?"
          confirmLabel={`Yes, refund${amountText}`}
          busyLabel="Refunding…"
          busy={write.isRunning}
          blocked={!ready}
          error={write.error}
          onClose={() => setConfirming(false)}
          onConfirm={() => void refund()}
        >
          <p className="text-text m-0 font-semibold">
            {amount === null
              ? 'Shopify will refund the amount it works out.'
              : `${money(amount, unit)} will be refunded${
                  draft.refundTo === 'store_credit' ? ' as store credit' : ''
                }.`}
          </p>
          <p className="m-0">This is done in Shopify and can’t be undone from the CRM.</p>
        </ActionDialog>
      )}
    </div>
  )
}
