import { useState } from 'react'
import { CheckField } from '../../../components/ui/CheckField.tsx'
import { api } from '../../../lib/api/endpoints.ts'
import type { ReturnRecord } from '../../../lib/api/returns.ts'
import { useCalculation } from '../hooks/useReturnQueries.ts'
import { successText, useReturnWrite } from '../hooks/useReturnWrite.ts'
import {
  buildProcessBody,
  buildProcessCalculation,
  overrideProblem,
  processDefaults,
  readMoney,
  type ProcessDraft,
} from '../utils/drafts.ts'
import { money, returnTitle, unprocessedUnits } from '../utils/format.ts'
import { DisposeTable } from './DisposeTable.tsx'
import { DeliveryRefundFields, RefundTargetFields } from './RefundOptions.tsx'
import {
  ActionDialog,
  BackLink,
  Columns,
  Figures,
  FromShopify,
  MoreOptions,
  Panel,
  PRIMARY,
  TextField,
} from './shared.tsx'

/**
 * **Restock and refund** — one Shopify call. The amount shown is Shopify's (a lower one may be
 * typed over it, never a higher one). The button works only while the figures belong to exactly
 * what is chosen, and **asks before the money moves**.
 */
export function ProcessReturnView({
  record,
  paymentName,
  onCancel,
  onDone,
  onChanged,
}: {
  record: ReturnRecord
  /** How the order was paid, when the page knows it. */
  paymentName?: string | null
  onCancel: () => void
  onDone: (message: string) => void
  onChanged?: () => void
}) {
  // The return as it was when the screen opened: a re-read must not change the choices under it.
  const [lines] = useState(record.lines)
  const [draft, setDraft] = useState<ProcessDraft>(() => processDefaults(lines))
  const [confirming, setConfirming] = useState(false)
  const write = useReturnWrite(onChanged)
  const change = (changes: Partial<ProcessDraft>) =>
    setDraft((current) => ({ ...current, ...changes }))

  const calculation = useCalculation(
    `process:${record.id}`,
    buildProcessCalculation(draft, lines),
    (body) => api.returns.calculateProcess(record.id, body),
  )
  const figures = calculation.figures
  const unit = figures?.currency ?? record.currency
  const override = overrideProblem(draft.amount, figures?.total ?? null)
  const body = buildProcessBody(draft, lines)
  const ready = Boolean(body) && !override && calculation.isCurrent && figures !== null
  const amount = readMoney(draft.amount).value ?? figures?.total ?? null
  const amountText = amount === null ? '' : ` ${money(amount, unit)}`

  async function refund() {
    if (!body || !ready) return
    const result = await write.run(() => api.returns.process(record.id, body))
    if (!result) return
    setConfirming(false)
    onDone(successText(result, 'Restocked and refunded in Shopify.'))
  }

  return (
    <div className="flex flex-col gap-2.5">
      <BackLink onClick={onCancel} />
      <Columns>
        <Panel title={`${returnTitle(record)} · goods received`}>
          {Object.keys(draft.lines).length === 0 ? (
            <p className="text-text-muted m-0 text-[0.84rem]">
              No items are left to process. Shopify works out what is still to be
              refunded.
            </p>
          ) : (
            <DisposeTable
              lines={lines}
              drafts={draft.lines}
              limitOf={unprocessedUnits}
              shop={record.shopKey}
              onChange={(next) => change({ lines: next })}
            />
          )}
        </Panel>

        <Panel title="Refund" badge={<FromShopify />}>
          <Figures
            calculation={calculation}
            totalLabel="Refund"
            currency={record.currency}
            empty="Choose at least one unit to see Shopify’s figures."
          />
          <RefundTargetFields
            value={draft.refundTo}
            paymentName={paymentName}
            onChange={(refundTo) => change({ refundTo })}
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
            Restock and refund{ready ? amountText : ''}
          </button>
          <p className="text-text-muted m-0 text-[0.8rem]">
            One Shopify call restocks and refunds together. The CRM then re-reads the
            order, so the payment status, stock and timeline match Shopify.
          </p>
          <MoreOptions>
            <DeliveryRefundFields
              choice={draft.delivery}
              amount={draft.deliveryAmount}
              onChoice={(delivery) => change({ delivery })}
              onAmount={(deliveryAmount) => change({ deliveryAmount })}
            />
            <TextField
              label="Refund a lower amount (£, optional)"
              inputMode="decimal"
              placeholder="Shopify’s figure"
              maxLength={10}
              value={draft.amount}
              problem={override}
              onChange={(value) => change({ amount: value })}
            />
            <TextField
              label="Note (optional)"
              maxLength={500}
              value={draft.note}
              onChange={(note) => change({ note })}
            />
          </MoreOptions>
        </Panel>
      </Columns>

      {confirming && (
        <ActionDialog
          title={`Restock and refund ${returnTitle(record)}?`}
          confirmLabel={`Yes, refund${amountText}`}
          busyLabel="Refunding…"
          busy={write.isRunning}
          blocked={!ready || write.outcomeUnknown}
          error={write.error}
          onClose={() => setConfirming(false)}
          onConfirm={() => void refund()}
        >
          <p className="text-text m-0 font-semibold">
            {amount === null
              ? 'Shopify will refund the amount it works out.'
              : `${money(amount, unit)} will be refunded to ${
                  draft.refundTo === 'store_credit'
                    ? 'store credit'
                    : 'the original payment'
                }.`}
          </p>
          <p className="m-0">
            This moves money in Shopify and can’t be undone from the CRM.
          </p>
        </ActionDialog>
      )}
    </div>
  )
}
