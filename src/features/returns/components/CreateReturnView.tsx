import { useState } from 'react'
import { CheckField } from '../../../components/ui/CheckField.tsx'
import { DetailSkeleton } from '../../../components/ui/DetailSection.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { ReturnRecord, Returnable } from '../../../lib/api/returns.ts'
import { useCalculation, useReturnable } from '../hooks/useReturnQueries.ts'
import { successText, useReturnWrite } from '../hooks/useReturnWrite.ts'
import {
  buildReturnBody,
  EMPTY_LINE,
  emptyReturnDraft,
  returnProblems,
  type CreateLineDraft,
  type CreateReturnDraft,
} from '../utils/drafts.ts'
import { money } from '../utils/format.ts'
import {
  ActionDialog,
  Figures,
  INPUT,
  ItemName,
  Panel,
  PRIMARY,
  QuantityStepper,
  ROW,
  ScrollTable,
  SECONDARY,
  TD,
  TextField,
  TH,
} from './shared.tsx'

export interface CreatedReturn {
  message: string
  /** The new return, when the answer carries it. */
  record: ReturnRecord | null
  /** "Upload a return label" was chosen: the label window comes next. */
  wantsLabel: boolean
}

interface CreateReturnViewProps {
  /** The order's CRM id and store. */
  order: string
  shop: string | null
  currency: string | null
  onCancel: () => void
  onCreated: (created: CreatedReturn) => void
  onChanged?: () => void
}

/** The **Return** screen: what can be returned (Shopify's list), and Shopify's figures. */
export function CreateReturnView(props: CreateReturnViewProps) {
  const returnable = useReturnable(props.order, props.shop)

  if (returnable.isPending) return <DetailSkeleton />
  if (returnable.isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <FormMessage tone="error">{toUserMessage(returnable.error)}</FormMessage>
        <div className="flex gap-2">
          <button type="button" className={SECONDARY} onClick={props.onCancel}>
            Back to returns
          </button>
          <button
            type="button"
            className={PRIMARY}
            onClick={() => void returnable.refetch()}
          >
            Try again
          </button>
        </div>
      </div>
    )
  }
  if (!returnable.data.items.some((item) => item.quantityReturnable > 0)) {
    return (
      <Panel title="Select return items">
        <p className="m-0 text-[0.84rem]">
          Shopify has nothing on this order that can be returned. Only delivered items can
          come back; use <b>Refund</b> for items that were not shipped.
        </p>
        <div>
          <button type="button" className={SECONDARY} onClick={props.onCancel}>
            Back to returns
          </button>
        </div>
      </Panel>
    )
  }
  return <ReturnForm {...props} returnable={returnable.data} />
}

function ReturnForm({
  order,
  shop,
  currency,
  onCancel,
  onCreated,
  onChanged,
  returnable,
}: CreateReturnViewProps & { returnable: Returnable }) {
  const [draft, setDraft] = useState<CreateReturnDraft>(emptyReturnDraft)
  const [uploadLabel, setUploadLabel] = useState(false)
  const [tried, setTried] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const write = useReturnWrite(onChanged)

  const items = returnable.items.filter((item) => item.quantityReturnable > 0)
  const usable: Returnable = { ...returnable, items }
  const unit = returnable.currency ?? currency
  const problems = returnProblems(draft, usable)
  const body = buildReturnBody(draft, usable)
  const calculation = useCalculation(`return:${order}`, body, (asked) =>
    api.returns.calculateReturn(order, shop, asked),
  )

  const lineOf = (key: string): CreateLineDraft => draft.lines[key] ?? EMPTY_LINE
  const changeLine = (key: string, changes: Partial<CreateLineDraft>) =>
    setDraft((current) => ({
      ...current,
      lines: {
        ...current.lines,
        [key]: { ...(current.lines[key] ?? EMPTY_LINE), ...changes },
      },
    }))
  const everything = items.every(
    (item) =>
      lineOf(String(item.fulfillmentLineItemId)).quantity === item.quantityReturnable,
  )
  const chooseAll = (all: boolean) =>
    setDraft((current) => ({
      ...current,
      lines: Object.fromEntries(
        items.map((item) => {
          const key = String(item.fulfillmentLineItemId)
          return [
            key,
            {
              ...(current.lines[key] ?? EMPTY_LINE),
              quantity: all ? item.quantityReturnable : 0,
            },
          ]
        }),
      ),
    }))

  function ask() {
    setTried(true)
    if (!body || problems.reasons.length > 0) return
    write.reset()
    setConfirming(true)
  }

  async function create() {
    if (!body) return
    const result = await write.run(() =>
      api.returns.create(order, shop, { ...body, notify_customer: draft.notify }),
    )
    if (!result) return
    setConfirming(false)
    onCreated({
      message: successText(result, 'Return created.'),
      record: result.return,
      wantsLabel: uploadLabel,
    })
  }

  const hint =
    problems.units === 0
      ? 'Choose at least one item.'
      : problems.reasons.length > 0
        ? `${problems.units} selected. Each item needs a reason.`
        : `${problems.units} unit${problems.units === 1 ? '' : 's'} selected.`

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] xl:items-start">
      <Panel
        title="Select return items"
        aside={
          <CheckField
            label="Return the whole order"
            checked={everything}
            onChange={chooseAll}
          />
        }
      >
        <ScrollTable>
          <thead>
            <tr>
              <th className={TH}>Item</th>
              <th className={`${TH} text-right`}>Returnable</th>
              <th className={TH}>Return</th>
              <th className={TH}>Reason</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const key = String(item.fulfillmentLineItemId)
              const line = lineOf(key)
              const needsReason = tried && problems.reasons.includes(key)
              return (
                <tr key={key} className={ROW}>
                  <td className={TD}>
                    <ItemName
                      title={item.title}
                      variant={item.variantTitle}
                      sku={item.sku}
                      image={item.imageUrl}
                      extra={
                        item.price !== null && (
                          <span className="text-text-muted text-[0.74rem]">
                            {money(item.price, unit)} each
                          </span>
                        )
                      }
                    />
                  </td>
                  <td className={`${TD} text-right tabular-nums`}>
                    {item.quantityReturnable}
                  </td>
                  <td className={TD}>
                    <QuantityStepper
                      label={item.title}
                      value={line.quantity}
                      max={item.quantityReturnable}
                      onChange={(quantity) => changeLine(key, { quantity })}
                    />
                  </td>
                  <td className={`${TD} min-w-56`}>
                    {line.quantity > 0 ? (
                      <div className="flex flex-col gap-1.5">
                        {returnable.reasons.length > 0 && (
                          <SelectField
                            id={`reason-${key}`}
                            label={`Reason for ${item.title}`}
                            hideLabel
                            compact
                            value={line.reason}
                            options={[
                              { value: '', label: 'Select a reason' },
                              ...returnable.reasons,
                            ]}
                            onChange={(reason) => changeLine(key, { reason })}
                          />
                        )}
                        {needsReason && (
                          <p role="alert" className="text-danger m-0 text-[0.74rem]">
                            Choose a reason.
                          </p>
                        )}
                        <input
                          type="text"
                          aria-label={`Note for ${item.title}`}
                          placeholder="Note (optional)"
                          maxLength={500}
                          value={line.note}
                          onChange={(event) =>
                            changeLine(key, { note: event.target.value })
                          }
                          className={INPUT}
                        />
                      </div>
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </ScrollTable>

        <div className="grid gap-3 sm:grid-cols-3">
          <SelectField
            id="return-shipping"
            label="Return shipping"
            value={uploadLabel ? 'label' : 'none'}
            options={[
              { value: 'none', label: 'No shipping required' },
              { value: 'label', label: 'Upload a return label' },
            ]}
            onChange={(value) => setUploadLabel(value === 'label')}
          />
          <TextField
            label="Return shipping fee (£)"
            inputMode="decimal"
            placeholder="0.00"
            maxLength={10}
            value={draft.shippingFee}
            problem={problems.fee}
            onChange={(shippingFee) =>
              setDraft((current) => ({ ...current, shippingFee }))
            }
          />
          <TextField
            label="Restocking fee (%)"
            inputMode="decimal"
            placeholder="0"
            maxLength={5}
            value={draft.restockingPercent}
            problem={problems.percent}
            onChange={(restockingPercent) =>
              setDraft((current) => ({ ...current, restockingPercent }))
            }
          />
        </div>
        {uploadLabel && (
          <p className="text-text-muted m-0 text-[0.78rem]">
            You will be asked for the label link or tracking number once the return is
            created.
          </p>
        )}
        <CheckField
          label="Send the customer Shopify’s return email"
          checked={draft.notify}
          onChange={(notify) => setDraft((current) => ({ ...current, notify }))}
        />
      </Panel>

      <Panel title="Summary">
        <Figures
          calculation={calculation}
          totalLabel="Expected refund"
          currency={unit}
          empty="Choose items to see Shopify’s figures."
        />
        <p className="text-text-muted m-0 text-[0.76rem]">
          Shopify works out these figures. Creating a return doesn’t refund any money.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={SECONDARY} onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className={PRIMARY} disabled={!body} onClick={ask}>
            Create return
          </button>
        </div>
        <p role="status" className="text-text-muted m-0 text-[0.76rem]">
          {hint}
        </p>
      </Panel>

      {confirming && (
        <ActionDialog
          title="Create this return?"
          confirmLabel="Yes, create return"
          busyLabel="Creating…"
          busy={write.isRunning}
          blocked={write.outcomeUnknown}
          error={write.error}
          onClose={() => setConfirming(false)}
          onConfirm={() => void create()}
        >
          <p className="m-0">
            A return for {problems.units} unit{problems.units === 1 ? '' : 's'} will be
            created in Shopify. No money is refunded yet.
            {draft.notify ? ' Shopify will email the customer.' : ''}
          </p>
        </ActionDialog>
      )}
    </div>
  )
}
