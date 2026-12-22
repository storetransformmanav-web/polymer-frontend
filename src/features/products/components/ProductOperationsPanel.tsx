import { useId, useState, type ReactNode } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
import type { BadgeTone } from '../../../components/ui/badgeTones.ts'
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ClockIcon,
  PlusIcon,
  StoreIcon,
  TruckIcon,
} from '../../../components/ui/icons.tsx'
import { KpiCards, type Kpi } from '../../../components/ui/KpiCards.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { fieldLabel } from '../../../lib/fieldLabel.ts'
import { formatDateTimeAmPm } from '../../../lib/format.ts'
import { plainName } from '../../../lib/api/productOperations.ts'
import type {
  MissingReason,
  OperationsFact,
  OperationsVariant,
  ProductDelivery,
} from '../../../lib/api/productOperations.ts'
import {
  DELIVERY_PAGE_SIZE,
  useProductDeliveries,
  useProductOperations,
} from '../hooks/useProductOperations.ts'
import { AddDeliveryDialog, ReceiveDeliveryDialog } from './ProductDeliveryDialogs.tsx'

const STATUS_TABS = [
  { value: 'expected', label: 'Expected' },
  { value: 'received', label: 'Received' },
  { value: 'cancelled', label: 'Cancelled' },
] as const

const TH = 'px-3 py-2.5 text-[0.7rem] font-bold whitespace-nowrap text-text'
const TD = 'border-border border-t px-3 py-2.5 text-[0.85rem]'
const BUTTON =
  'inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 text-[0.8rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

const figure = (value: number | null) =>
  value === null ? '—' : value.toLocaleString('en-GB')

/** A day (`2027-01-12`) written the UK way; a date-time keeps its time. */
function dayText(value: string): string {
  if (value === '') return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(`${value}T00:00:00Z`))
  }
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : formatDateTimeAmPm(value)
}

function Facts({ title, facts }: { title: string; facts: OperationsFact[] }) {
  return (
    <section className="border-border bg-bg rounded-xl border p-3.5">
      <h5 className="text-text-muted m-0 mb-2 text-[0.7rem] font-bold tracking-wider uppercase">
        {title}
      </h5>
      {facts.length === 0 ? (
        <p className="text-text-muted text-[0.82rem]">Nothing recorded.</p>
      ) : (
        <dl className="m-0 grid grid-cols-2 gap-x-5 gap-y-2.5 text-[0.83rem]">
          {facts.map((fact) => (
            <div key={fact.key} className="min-w-0">
              <dt className="text-text-muted text-[0.7rem] font-bold uppercase">
                {fieldLabel(fact.key)}
              </dt>
              <dd className="text-text m-0 break-words">
                {fact.value}
                {fact.source !== '' && (
                  <span className="text-text-muted ml-1.5 text-[0.7rem]">
                    · from {fact.source}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

/**
 * What is still empty, grouped by the backend's own reason text ("Not in Sage: …", "Only kept in the CRM:
 * staff enter it here."). A field the backend lists without a reason goes in a last group of its own.
 */
function MissingBlock({ variant }: { variant: OperationsVariant }) {
  const groups = new Map<string, string[]>()
  const reasoned = new Set<string>()
  const add = (reason: MissingReason) => {
    reasoned.add(reason.field)
    const list = groups.get(reason.message) ?? []
    list.push(plainName(reason.field))
    groups.set(reason.message, list)
  }
  variant.missingReasons.forEach(add)
  const noReason = variant.missing.filter(
    (name) =>
      !reasoned.has(name) &&
      !variant.missingReasons.some((r) => plainName(r.field) === name),
  )
  const chip =
    'border-warning/40 bg-warning-bg text-text rounded-full border px-2.5 py-0.5 text-[0.72rem] font-semibold'
  return (
    <div className="border-warning/40 bg-warning-bg/40 border text-[0.8rem]">
      <p className="text-warning border-warning/30 m-0 border-b px-3 py-2.5 text-[0.85rem] font-bold">
        Still to fill in ({variant.missing.length})
      </p>
      <div className="flex flex-col gap-2 p-2.5">
        {[...groups.entries()].map(([message, fields]) => (
          <div
            key={message}
            className="border-border bg-surface flex flex-col gap-2 border p-2.5"
          >
            <p className="m-0 flex items-start gap-2 leading-snug">
              <span
                aria-hidden="true"
                className="bg-warning mt-1.5 h-2 w-2 shrink-0 rounded-full"
              />
              <span className="flex-1">{message}</span>
              <span className="border-border rounded-full border px-2 text-[0.7rem] font-bold">
                {fields.length}
              </span>
            </p>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {fields.map((field) => (
                <li key={field} className={chip}>
                  {field}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {noReason.length > 0 && (
          <div className="border-border bg-surface border p-2.5">
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {noReason.map((field) => (
                <li key={field} className={chip}>
                  {field}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}

/** One variant as an accordion row: its stock in the header, details and purchasing when opened. */
function VariantRow({ variant }: { variant: OperationsVariant }) {
  const [open, setOpen] = useState(false)
  const bodyId = useId()
  const cells: { label: string; value: string; tone?: string }[] = [
    { label: 'In stock', value: figure(variant.inStock) },
    { label: 'Allocated', value: figure(variant.allocated) },
    { label: 'Free', value: figure(variant.free), tone: 'text-accent font-bold' },
    { label: 'On order', value: figure(variant.onOrder) },
    { label: 'Website', value: figure(variant.website) },
  ]
  return (
    <div className="border-border-strong bg-bg overflow-hidden rounded-xl border">
      <h4 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((current) => !current)}
          className="hover:bg-accent-tint/60 focus-visible:outline-accent flex w-full cursor-pointer flex-wrap items-center gap-x-5 gap-y-2 border-none bg-transparent px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2"
        >
          <span className="flex min-w-40 flex-1 flex-col">
            <span className="flex items-center gap-2 text-[0.92rem] font-semibold">
              {variant.title || 'Variant'}
              {variant.missing.length > 0 && (
                <span
                  title={`Missing: ${variant.missing.join(', ')}`}
                  className="border-warning/40 bg-warning-bg text-warning border px-2 py-0.5 text-[0.7rem] font-bold"
                >
                  {variant.missing.length} to fill in
                </span>
              )}
            </span>
            {variant.sku && (
              <span className="text-text-muted text-[0.75rem] font-normal">
                SKU {variant.sku}
              </span>
            )}
          </span>
          {cells.map((cell) => (
            <span key={cell.label} className="flex min-w-16 flex-col items-end">
              <span className="text-text-muted text-[0.65rem] font-bold uppercase">
                {cell.label}
              </span>
              <span
                className={`text-[0.88rem] tabular-nums ${cell.tone ?? 'font-semibold'}`}
              >
                {cell.value}
              </span>
            </span>
          ))}
          <span className="flex min-w-24 flex-col items-end">
            <span className="text-text-muted text-[0.65rem] font-bold uppercase">
              Next delivery
            </span>
            <span className="text-[0.85rem] font-semibold">
              {dayText(variant.nextDelivery)}
            </span>
          </span>
          <ChevronDownIcon
            width={16}
            height={16}
            className={`text-text-muted shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </h4>
      {open && (
        <div
          id={bodyId}
          role="region"
          aria-label={`${variant.title} details`}
          className="bg-surface border-border flex flex-col gap-3 border-t p-3.5"
        >
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <Facts title="Details" facts={variant.details} />
            <Facts title="Purchasing" facts={variant.purchasing} />
          </div>
          {variant.reorderLevel !== null && (
            <p className="text-text-muted text-[0.8rem]">
              Reorder level:{' '}
              <strong className="text-text">{figure(variant.reorderLevel)}</strong>
            </p>
          )}
          {variant.missing.length > 0 ? (
            <MissingBlock variant={variant} />
          ) : (
            <p className="border-accent/40 bg-accent-tint text-accent m-0 flex items-center gap-2 border px-3 py-2.5 text-[0.82rem] font-semibold">
              <CheckCircleIcon width={16} height={16} className="shrink-0" />
              Nothing missing for this variant.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function deliveryTone(delivery: ProductDelivery): BadgeTone {
  if (delivery.status === 'received') return 'success'
  if (delivery.status === 'cancelled') return 'neutral'
  if ((delivery.receivedQuantity ?? 0) > 0) return 'warning'
  return 'info'
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-10 text-center text-[0.9rem]">
      {children}
    </div>
  )
}

/**
 * A product's **Stock & deliveries** tab: Sage stock per variant (an accordion row each, with its case /
 * pack / pallet details and purchasing) and the product's deliveries on order. `GET /products/{id}/operations`
 * and `…/deliveries`, asked for only when the tab is opened. Every figure, label and status is the
 * backend's; adding or receiving a delivery is a record only (Sage and Shopify stock are not changed).
 */
export function ProductOperationsPanel({
  productId,
  shop,
  canManage,
}: {
  /** The product's CRM id (UUID). */
  productId: string
  shop?: string
  /** Whether the person may add and receive deliveries (the backend still decides). */
  canManage: boolean
}) {
  const operations = useProductOperations(productId, shop)
  const [status, setStatus] = useState<string>('expected')
  const deliveries = useProductDeliveries(productId, shop, status)
  const [adding, setAdding] = useState(false)
  const [receiving, setReceiving] = useState<ProductDelivery | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const data = operations.data

  const kpis: Kpi[] = [
    {
      label: 'In stock',
      value: figure(data?.totals.inStock ?? null),
      icon: CheckCircleIcon,
      tone: 'good',
    },
    {
      label: 'Allocated',
      value: figure(data?.totals.allocated ?? null),
      icon: ClockIcon,
    },
    { label: 'Free', value: figure(data?.totals.free ?? null), icon: CheckCircleIcon },
    { label: 'On order', value: figure(data?.totals.onOrder ?? null), icon: TruckIcon },
    {
      label: 'Website stock',
      value: figure(data?.totals.website ?? null),
      icon: StoreIcon,
    },
    {
      label: 'Next delivery',
      value: data ? dayText(data.nextDelivery) : '—',
      icon: TruckIcon,
    },
  ]
  const missingCount =
    data?.variants.filter((variant) => variant.missing.length > 0).length ?? 0

  if (operations.error) {
    return (
      <Message>
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="text-text font-semibold">Couldn&apos;t load stock details</p>
          <p>{operations.error}</p>
        </div>
        <button
          type="button"
          onClick={operations.retry}
          className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
        >
          Try again
        </button>
      </Message>
    )
  }

  const variantOptions = [
    { value: '', label: 'All variants' },
    ...(data?.variants ?? [])
      .filter((variant) => variant.id !== '')
      .map((variant) => ({ value: variant.id, label: variant.title || variant.sku })),
  ]

  return (
    <div className="flex flex-col gap-4">
      {notice && (
        <p
          role="status"
          className="bg-accent-tint text-accent rounded-lg px-3 py-2.5 text-[0.85rem] font-semibold"
        >
          {notice}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <h3 className="m-0 text-[0.95rem] font-semibold">Stock summary</h3>
        {data?.sageDataAsOf && (
          <span className="border-border bg-bg text-text-muted px-2.5 py-1 text-[0.75rem]">
            Sage data as of {dayText(data.sageDataAsOf)}
          </span>
        )}
        {data && missingCount > 0 && (
          <p className="bg-warning-bg text-warning m-0 flex items-center gap-1.5 px-2.5 py-1 text-[0.78rem]">
            <AlertTriangleIcon width={14} height={14} className="shrink-0" />
            <span>
              <strong>Some information is missing</strong> on {missingCount}{' '}
              {missingCount === 1 ? 'variant' : 'variants'}. Open a row to see what.
            </span>
          </p>
        )}
        {data && data.variants.length > 0 && missingCount === 0 && (
          <span className="border-accent/40 bg-accent-tint text-accent inline-flex items-center gap-1.5 border px-2.5 py-1 text-[0.78rem] font-bold">
            <CheckCircleIcon width={14} height={14} />
            All details filled in
          </span>
        )}
      </div>

      <KpiCards items={kpis} compact />

      <section aria-label="Stock by variant" className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="m-0 text-[0.95rem] font-semibold">Stock by variant</h3>
        </div>
        {operations.isPending ? (
          Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="border-border bg-bg h-14 animate-pulse rounded-xl border"
            />
          ))
        ) : data && data.variants.length > 0 ? (
          data.variants.map((variant, index) => (
            <VariantRow key={variant.id || index} variant={variant} />
          ))
        ) : (
          <p className="text-text-muted text-[0.88rem]">
            No variants found in Sage for this product.
          </p>
        )}
      </section>

      <section
        aria-label="Deliveries"
        className="border-border bg-bg overflow-hidden rounded-2xl border"
      >
        <div className="border-border bg-accent-tint/60 flex flex-wrap items-center gap-3 border-b px-4 py-2.5">
          <h3 className="m-0 flex-1 text-[0.95rem] font-semibold">Deliveries</h3>
          <div className="w-48">
            <SelectField
              compact
              inline
              id="product-deliveries-variant"
              label="Variant"
              value={deliveries.variantId}
              options={variantOptions}
              onChange={deliveries.setVariantId}
            />
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setNotice(null)
                setAdding(true)
              }}
              className={`${BUTTON} border-accent bg-accent text-white hover:opacity-90`}
            >
              <PlusIcon width={14} height={14} />
              Add delivery
            </button>
          )}
        </div>
        <div
          role="tablist"
          aria-label="Delivery status"
          className="border-border flex gap-1.5 border-b px-4 py-2"
        >
          {STATUS_TABS.map((tab) => {
            const on = tab.value === status
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setStatus(tab.value)
                  deliveries.setPage(1)
                }}
                className={`h-8 cursor-pointer rounded-lg border px-3.5 text-[0.8rem] font-semibold transition-colors ${
                  on
                    ? 'border-accent bg-accent text-white'
                    : 'border-border bg-bg text-text hover:border-accent'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        {deliveries.error ? (
          <Message>
            <p>{deliveries.error}</p>
            <button
              type="button"
              onClick={deliveries.retry}
              className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
            >
              Try again
            </button>
          </Message>
        ) : !deliveries.isPending && deliveries.items.length === 0 ? (
          <Message>
            <TruckIcon width={26} height={26} />
            <p>
              No {status} deliveries{deliveries.variantId ? ' for this variant' : ''}.
            </p>
          </Message>
        ) : (
          <div
            aria-busy={deliveries.isPending || deliveries.isFetching}
            className="max-h-[28rem] overflow-auto"
          >
            <table className="w-full min-w-[60rem] border-collapse text-left">
              <thead className="bg-table-head border-border-strong sticky top-0 border-b">
                <tr>
                  <th className={TH}>Variant</th>
                  <th className={TH}>PO</th>
                  <th className={TH}>Supplier</th>
                  <th className={`${TH} text-right`}>Ordered</th>
                  <th className={`${TH} text-right`}>Received</th>
                  <th className={`${TH} text-right`}>Outstanding</th>
                  <th className={TH}>Expected</th>
                  <th className={`${TH} text-center`}>Status</th>
                  {canManage && <th className={`${TH} text-center`}>Action</th>}
                </tr>
              </thead>
              <tbody>
                {deliveries.isPending
                  ? Array.from({ length: 3 }, (_, index) => (
                      <tr key={index} aria-hidden="true">
                        <td colSpan={canManage ? 9 : 8} className={TD}>
                          <div className="bg-surface h-5 animate-pulse rounded" />
                        </td>
                      </tr>
                    ))
                  : deliveries.items.map((delivery) => (
                      <tr key={delivery.id} className="hover:bg-accent-tint/40">
                        <td className={TD}>
                          <div className="font-semibold">
                            {delivery.variantTitle || '—'}
                          </div>
                          {delivery.sku && (
                            <div className="text-text-muted text-[0.75rem]">
                              {delivery.sku}
                            </div>
                          )}
                        </td>
                        <td className={TD}>{delivery.poNumber || '—'}</td>
                        <td className={TD}>
                          {delivery.supplier || '—'}
                          {delivery.note && (
                            <div className="text-text-muted text-[0.75rem]">
                              {delivery.note}
                            </div>
                          )}
                        </td>
                        <td className={`${TD} text-right tabular-nums`}>
                          {figure(delivery.quantity)}
                        </td>
                        <td className={`${TD} text-right tabular-nums`}>
                          {figure(delivery.receivedQuantity)}
                        </td>
                        <td className={`${TD} text-right tabular-nums`}>
                          {figure(delivery.outstanding)}
                        </td>
                        <td className={TD}>
                          {dayText(
                            delivery.status === 'received'
                              ? delivery.receivedOn
                              : delivery.expectedOn,
                          )}
                          {delivery.late && (
                            <div className="text-danger text-[0.72rem] font-bold">
                              Late
                            </div>
                          )}
                        </td>
                        <td className={`${TD} text-center`}>
                          <Badge tone={deliveryTone(delivery)}>
                            {delivery.statusLabel || delivery.status || '—'}
                          </Badge>
                        </td>
                        {canManage && (
                          <td className={`${TD} text-center`}>
                            {delivery.status === 'expected' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setNotice(null)
                                  setReceiving(delivery)
                                }}
                                className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
                              >
                                Receive
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        )}
        {deliveries.data && deliveries.data.total > DELIVERY_PAGE_SIZE && (
          <PaginationFooter
            compact
            page={deliveries.data.page}
            pageSize={DELIVERY_PAGE_SIZE}
            total={deliveries.data.total}
            totalPages={deliveries.data.totalPages}
            onPageChange={deliveries.setPage}
            onPageSizeChange={() => undefined}
            sizes={[DELIVERY_PAGE_SIZE]}
          />
        )}
        <p className="bg-accent-tint/40 border-border text-text-muted border-t px-4 py-2 text-[0.75rem]">
          Expected deliveries first, earliest at the top; received and cancelled newest
          first. Recording a delivery does not change stock in Sage or Shopify.
        </p>
      </section>

      {adding && (
        <AddDeliveryDialog
          productId={productId}
          shop={shop}
          onClose={() => setAdding(false)}
          onDone={(message) => {
            setAdding(false)
            setNotice(message)
          }}
        />
      )}
      {receiving && (
        <ReceiveDeliveryDialog
          productId={productId}
          shop={shop}
          delivery={receiving}
          onClose={() => setReceiving(null)}
          onDone={(message) => {
            setReceiving(null)
            setNotice(message)
          }}
        />
      )}
    </div>
  )
}
