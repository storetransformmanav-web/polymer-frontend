import { useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { TruckIcon } from '../../../components/ui/icons.tsx'
import type { ProductDelivery } from '../../../lib/api/productOperations.ts'
import { useAddDelivery, useReceiveDelivery } from '../hooks/useProductOperations.ts'

const FIELD =
  'border-border bg-surface text-text focus:border-accent h-9 rounded-lg border px-3 text-[0.85rem] font-normal outline-none'
const LABEL = 'flex flex-col gap-1 text-[0.78rem] font-semibold text-text'
const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
const NOTE_MAX = 500
const TEXT_MAX = 100

const ICON = (
  <span
    aria-hidden="true"
    className="bg-accent-tint text-accent border-accent/20 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
  >
    <TruckIcon width={17} height={17} />
  </span>
)

/** Today's date as `yyyy-mm-dd` on the UK clock. */
function todayUk(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(
    new Date(),
  )
}

const wholeNumber = (text: string) => /^\d+$/.test(text.trim())

/**
 * Records a delivery on order (`POST /products/{id}/deliveries`). A record only — nothing is changed in
 * Sage or Shopify; it shows as on order and sets the next delivery. Only the button sends; a refusal
 * shows inside the window, which stays open with what was typed. The API takes no variant.
 */
export function AddDeliveryDialog({
  productId,
  shop,
  onClose,
  onDone,
}: {
  productId: string
  shop?: string
  onClose: () => void
  onDone: (message: string) => void
}) {
  const { add, isAdding, error, reset } = useAddDelivery(productId)
  const [quantity, setQuantity] = useState('')
  const [expectedOn, setExpectedOn] = useState('')
  const [po, setPo] = useState('')
  const [supplier, setSupplier] = useState('')
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)

  const quantityError =
    !wholeNumber(quantity) || Number(quantity) < 1
      ? 'Enter a whole number above 0.'
      : null
  const dateError = expectedOn === '' ? 'Choose the expected date.' : null

  async function submit() {
    setTried(true)
    if (quantityError || dateError) return
    try {
      const answer = await add({
        quantity: Number(quantity),
        expected_on: expectedOn,
        ...(po.trim() ? { po_number: po.trim() } : {}),
        ...(supplier.trim() ? { supplier: supplier.trim() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(shop ? { shop } : {}),
      })
      onDone(answer.message || 'Delivery added.')
    } catch {
      // The backend's reason is shown below (the hook keeps it).
    }
  }

  function edit(change: () => void) {
    reset()
    change()
  }

  return (
    <Dialog
      title="Add delivery"
      role="dialog"
      wide
      banded
      plain
      icon={ICON}
      subtitle="A record only: it shows as on order and sets the next delivery."
      onClose={onClose}
      closeDisabled={isAdding}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isAdding}
            className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={isAdding}
            className={`${BUTTON} border-accent bg-accent text-white hover:opacity-90`}
          >
            {isAdding ? 'Adding…' : 'Add delivery'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className={LABEL}>
          Quantity
          <input
            data-autofocus
            inputMode="numeric"
            value={quantity}
            maxLength={9}
            onChange={(event) => edit(() => setQuantity(event.target.value))}
            className={FIELD}
          />
          {tried && quantityError && (
            <span className="text-danger text-[0.75rem] font-normal">
              {quantityError}
            </span>
          )}
        </label>
        <label className={LABEL}>
          Expected on
          <input
            type="date"
            value={expectedOn}
            onChange={(event) => edit(() => setExpectedOn(event.target.value))}
            className={FIELD}
          />
          {tried && dateError && (
            <span className="text-danger text-[0.75rem] font-normal">{dateError}</span>
          )}
        </label>
        <label className={LABEL}>
          PO number (optional)
          <input
            value={po}
            maxLength={TEXT_MAX}
            onChange={(event) => edit(() => setPo(event.target.value))}
            className={FIELD}
          />
        </label>
        <label className={LABEL}>
          Supplier (optional)
          <input
            value={supplier}
            maxLength={TEXT_MAX}
            onChange={(event) => edit(() => setSupplier(event.target.value))}
            className={FIELD}
          />
        </label>
      </div>
      <label className={LABEL}>
        Note (optional)
        <textarea
          rows={2}
          value={note}
          maxLength={NOTE_MAX}
          onChange={(event) => edit(() => setNote(event.target.value))}
          className={`${FIELD} h-auto py-2`}
        />
      </label>
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>
  )
}

/**
 * Records what has arrived (`PATCH /products/{id}/deliveries/{delivery_id}`). The quantity is the TOTAL
 * received so far: reaching the ordered quantity closes the delivery, less keeps it open as part
 * received. A record only — stock in Sage and Shopify is not changed.
 */
export function ReceiveDeliveryDialog({
  productId,
  shop,
  delivery,
  onClose,
  onDone,
}: {
  productId: string
  shop?: string
  delivery: ProductDelivery
  onClose: () => void
  onDone: (message: string) => void
}) {
  const { receive, isReceiving, error, reset } = useReceiveDelivery(productId)
  const [total, setTotal] = useState(String(delivery.quantity ?? ''))
  const [receivedOn, setReceivedOn] = useState(todayUk)
  const [tried, setTried] = useState(false)

  const totalError = !wholeNumber(total) ? 'Enter a whole number, 0 or more.' : null
  const dateError = receivedOn === '' ? 'Choose the date it arrived.' : null

  async function submit() {
    setTried(true)
    if (totalError || dateError) return
    try {
      const answer = await receive({
        id: delivery.id,
        body: {
          received_quantity: Number(total),
          received_on: receivedOn,
          ...(shop ? { shop } : {}),
        },
      })
      onDone(answer.message || 'Delivery updated.')
    } catch {
      // The backend's reason is shown below.
    }
  }

  return (
    <Dialog
      title="Receive delivery"
      role="dialog"
      wide
      banded
      plain
      icon={ICON}
      subtitle={`${delivery.variantTitle || 'Delivery'}${delivery.poNumber ? ` · PO ${delivery.poNumber}` : ''} · ordered ${delivery.quantity?.toLocaleString('en-GB') ?? '—'}`}
      onClose={onClose}
      closeDisabled={isReceiving}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isReceiving}
            data-autofocus
            className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={isReceiving}
            className={`${BUTTON} border-accent bg-accent text-white hover:opacity-90`}
          >
            {isReceiving ? 'Saving…' : 'Yes, update'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className={LABEL}>
          Received on
          <input
            type="date"
            value={receivedOn}
            onChange={(event) => {
              reset()
              setReceivedOn(event.target.value)
            }}
            className={FIELD}
          />
          {tried && dateError && (
            <span className="text-danger text-[0.75rem] font-normal">{dateError}</span>
          )}
        </label>
        <label className={LABEL}>
          Total received so far
          <input
            inputMode="numeric"
            value={total}
            maxLength={9}
            onChange={(event) => {
              reset()
              setTotal(event.target.value)
            }}
            className={FIELD}
          />
          {tried && totalError && (
            <span className="text-danger text-[0.75rem] font-normal">{totalError}</span>
          )}
        </label>
      </div>
      <p className="text-text-muted text-[0.8rem]">
        Enter the total, not just this arrival. Reaching the ordered quantity closes the
        delivery; less keeps it open as part received.
      </p>
      <p className="bg-warning-bg text-warning rounded-lg px-3 py-2 text-[0.8rem]">
        <strong>Record only.</strong> Stock in Sage and Shopify is not changed by this.
      </p>
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>
  )
}
