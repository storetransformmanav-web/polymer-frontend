import { useState } from 'react'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import {
  PRICE_METHODS,
  type PriceKind,
  type PriceList,
  type PriceMethod,
  type PriceRow,
} from '../../../lib/api/pricing.ts'
import { usePricingWrites } from '../hooks/usePricing.ts'
import { methodLabel } from '../utils/format.ts'
import { PricingConfirmDialog } from './PricingConfirmDialog.tsx'

const INPUT =
  'border-border bg-bg text-text focus:border-accent focus:outline-accent-tint h-10 w-full min-w-0 rounded-lg border px-3 text-[0.85rem] outline-none focus:outline-2'
const LABEL = 'text-text text-[0.78rem] font-semibold'

function Field({
  id,
  label,
  children,
}: {
  id: string
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      {children}
    </div>
  )
}

/** New price list: a code, a name and an optional note. */
export function CreateListDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (list: PriceList, message: string) => void
}) {
  const { create } = usePricingWrites()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const ready = code.trim() !== '' && name.trim() !== ''
  return (
    <PricingConfirmDialog
      title="New price list"
      confirmLabel="Create price list"
      confirmDisabled={!ready}
      wide
      onClose={onClose}
      onConfirm={async () => {
        const answer = await create.mutateAsync({
          code: code.trim(),
          name: name.trim(),
          ...(note.trim() ? { note: note.trim() } : {}),
        })
        onCreated(answer.list, answer.message)
      }}
    >
      <div className="flex flex-col gap-3 text-left">
        <Field id="pl-code" label="Code">
          <input
            id="pl-code"
            className={INPUT}
            maxLength={50}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </Field>
        <Field id="pl-name" label="Name">
          <input
            id="pl-name"
            className={INPUT}
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field id="pl-note" label="Note (optional)">
          <textarea
            id="pl-note"
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={`${INPUT} h-auto py-2`}
          />
        </Field>
      </div>
    </PricingConfirmDialog>
  )
}

/** Rename a list and change its note; only what changed is sent. */
export function EditListDialog({
  list,
  onClose,
  onSaved,
}: {
  list: PriceList
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const { update } = usePricingWrites()
  const [name, setName] = useState(list.name)
  const [note, setNote] = useState(list.note)
  const body: { name?: string; note?: string } = {}
  if (name.trim() !== list.name) body.name = name.trim()
  if (note.trim() !== list.note) body.note = note.trim()
  const changed = Object.keys(body).length > 0 && name.trim() !== ''
  return (
    <PricingConfirmDialog
      title={`Rename ${list.name}`}
      confirmLabel="Yes, update"
      confirmDisabled={!changed}
      wide
      onClose={onClose}
      onConfirm={async () => {
        const answer = await update.mutateAsync({
          code: list.code,
          kind: list.kind,
          body,
        })
        onSaved(answer.message)
      }}
    >
      <div className="flex flex-col gap-3 text-left">
        <Field id="pe-name" label="Name">
          <input
            id="pe-name"
            className={INPUT}
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field id="pe-note" label="Note">
          <textarea
            id="pe-note"
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={`${INPUT} h-auto py-2`}
          />
        </Field>
        <p className="text-text-muted m-0 text-[0.8rem]">
          This also updates the list in Shopify where it is used.
        </p>
      </div>
    </PricingConfirmDialog>
  )
}

/** Switch a list on or off. */
export function SwitchListDialog({
  list,
  onClose,
  onSaved,
}: {
  list: PriceList
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const { update } = usePricingWrites()
  const turningOn = !list.isActive
  return (
    <PricingConfirmDialog
      title={turningOn ? `Switch on ${list.name}?` : `Switch off ${list.name}?`}
      confirmLabel={turningOn ? 'Yes, switch on' : 'Yes, switch off'}
      danger={!turningOn}
      onClose={onClose}
      onConfirm={async () => {
        const answer = await update.mutateAsync({
          code: list.code,
          kind: list.kind,
          body: { is_active: turningOn },
        })
        onSaved(answer.message)
      }}
    >
      <p className="text-text m-0 text-left text-[0.9rem]">
        {turningOn
          ? 'Customers on this list will pay its prices again.'
          : 'Customers on this list will pay their next level instead.'}
      </p>
    </PricingConfirmDialog>
  )
}

/** Add a price (a SKU, how it is set and its value) or change one that is there. */
export function PriceDialog({
  code,
  kind,
  row,
  onClose,
  onSaved,
}: {
  code: string
  kind: PriceKind
  /** The price being changed; empty when adding. */
  row?: PriceRow
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const { savePrices } = usePricingWrites()
  const [sku, setSku] = useState(row?.sku ?? '')
  const [method, setMethod] = useState<string>(
    PRICE_METHODS.includes(row?.method as PriceMethod)
      ? (row?.method as string)
      : 'fixed',
  )
  const [value, setValue] = useState(row?.value !== null && row ? String(row.value) : '')
  const [minQty, setMinQty] = useState(row ? String(row.minQty) : '1')
  const number = Number(value)
  const qty = Number(minQty)
  const ready =
    sku.trim() !== '' &&
    value.trim() !== '' &&
    Number.isFinite(number) &&
    number >= 0 &&
    Number.isInteger(qty) &&
    qty >= 1
  return (
    <PricingConfirmDialog
      title={row ? `Change price for ${row.sku}` : 'Add a price'}
      confirmLabel="Yes, save"
      confirmDisabled={!ready}
      wide
      onClose={onClose}
      onConfirm={async () => {
        const answer = await savePrices.mutateAsync({
          code,
          kind,
          prices: [
            {
              sku: sku.trim(),
              method: method as PriceMethod,
              value: number,
              min_qty: qty,
            },
          ],
        })
        onSaved(answer.message)
      }}
    >
      <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
        <Field id="pr-sku" label="Product code (SKU)">
          <input
            id="pr-sku"
            className={INPUT}
            maxLength={100}
            value={sku}
            disabled={!!row}
            onChange={(e) => setSku(e.target.value)}
          />
        </Field>
        <Field id="pr-qty" label="From quantity">
          <input
            id="pr-qty"
            className={INPUT}
            inputMode="numeric"
            value={minQty}
            disabled={!!row}
            onChange={(e) => setMinQty(e.target.value)}
          />
        </Field>
        <SelectField
          id="pr-method"
          label="How the price is set"
          value={method}
          options={PRICE_METHODS.map((m) => ({ value: m, label: methodLabel(m) }))}
          onChange={setMethod}
        />
        <Field
          id="pr-value"
          label={
            method === 'percentage'
              ? 'Percentage'
              : method === 'amount'
                ? 'Amount (GBP)'
                : 'Price'
          }
        >
          <input
            id="pr-value"
            className={INPUT}
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </Field>
      </div>
    </PricingConfirmDialog>
  )
}

/** End a price: customers pay their next level; the history keeps it. */
export function EndPriceDialog({
  code,
  kind,
  row,
  onClose,
  onSaved,
}: {
  code: string
  kind: PriceKind
  row: PriceRow
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const { endPrice } = usePricingWrites()
  return (
    <PricingConfirmDialog
      title={`End the price for ${row.sku}?`}
      confirmLabel="Yes, end price"
      danger
      onClose={onClose}
      onConfirm={async () => {
        const answer = await endPrice.mutateAsync({
          code,
          kind,
          sku: row.sku,
          minQty: row.minQty,
        })
        onSaved(answer.message)
      }}
    >
      <p className="text-text m-0 text-left text-[0.9rem]">
        Customers will then pay their next level. The price stays in the history.
      </p>
    </PricingConfirmDialog>
  )
}
