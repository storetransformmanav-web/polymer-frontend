/**
 * A product's **Stock & deliveries** tab: `GET /products/{id}/operations` (Sage stock per variant, the
 * case / pack / pallet details, purchasing and what is missing) and the deliveries calls
 * (`GET` / `POST /products/{id}/deliveries`, `PATCH …/{delivery_id}`). Everything is read leniently —
 * a figure in an unexpected form shows as a dash, never fails the tab — and no field name, label or
 * status word is written in the app: the details and purchasing blocks are listed as the backend sends them.
 */

import { fieldLabel } from '../fieldLabel.ts'

type Raw = Record<string, unknown>

const isRaw = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const words = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''

/** A number sent as a number or as text; else null. */
export function numberOf(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  if (value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export interface OperationsFact {
  /** The backend's own key (`case_quantity`). */
  key: string
  value: string
  /** Where the backend says the value comes from (`website`, `sage`…), when it says. */
  source: string
}

/** Why one field is empty, in the backend's own words (`missing_reasons[]`). */
export interface MissingReason {
  /** The field's own key (`case_size`). */
  field: string
  /** The backend's reason key (`no_sage_match`, `staff_to_enter`…), kept to group by. */
  reason: string
  message: string
}

export interface OperationsVariant {
  id: string
  title: string
  sku: string
  inSage: boolean | null
  inStock: number | null
  allocated: number | null
  free: number | null
  onOrder: number | null
  nextDelivery: string
  website: number | null
  reorderLevel: number | null
  details: OperationsFact[]
  purchasing: OperationsFact[]
  /** What the backend says is still empty for this variant. */
  missing: string[]
  /** Why each empty field is empty; may cover fewer fields than `missing`. */
  missingReasons: MissingReason[]
}

export interface ProductOperations {
  totals: {
    inStock: number | null
    allocated: number | null
    free: number | null
    onOrder: number | null
    website: number | null
  }
  /** The next delivery as the backend sends it (a date, or a short text). */
  nextDelivery: string
  variants: OperationsVariant[]
  customPrinted: boolean | null
  sageDataAsOf: string
}

/** Scalars (and short lists of scalars) of a block, in the order the backend sent them. */
function factsOf(block: unknown, sources: Raw = {}): OperationsFact[] {
  if (!isRaw(block)) return []
  const facts: OperationsFact[] = []
  for (const [key, value] of Object.entries(block)) {
    const source = words(sources[key])
    if (typeof value === 'boolean') {
      facts.push({ key, value: value ? 'Yes' : 'No', source })
    } else if (Array.isArray(value)) {
      const list = value.map((item) => words(item)).filter(Boolean)
      if (list.length > 0) facts.push({ key, value: list.join(', '), source })
    } else {
      const text = words(value)
      if (text !== '') facts.push({ key, value: text, source })
    }
  }
  return facts
}

function missingReasonsOf(value: unknown): MissingReason[] {
  if (!Array.isArray(value)) return []
  const reasons: MissingReason[] = []
  for (const item of value) {
    if (!isRaw(item)) continue
    const field = words(item.field ?? item.key)
    const message = words(item.message)
    if (field === '' || message === '') continue
    reasons.push({ field, reason: words(item.reason), message })
  }
  return reasons
}

function missingOf(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) =>
      isRaw(item)
        ? words(item.label ?? item.name ?? item.field ?? item.key)
        : words(item),
    )
    .filter(Boolean)
    .map(plainName)
}

/** `case_quantity` → "Case quantity"; a name already written in words is kept. */
export function plainName(name: string): string {
  return /^[a-z0-9]+(_[a-z0-9]+)*$/.test(name) ? fieldLabel(name) : name
}

function dateText(value: unknown): string {
  if (isRaw(value)) return words(value.expected_on ?? value.date)
  return words(value)
}

function readVariant(raw: unknown): OperationsVariant | null {
  if (!isRaw(raw)) return null
  return {
    id: words(raw.variant_id ?? raw.id),
    title: words(raw.title ?? raw.variant_title ?? raw.name),
    sku: words(raw.sku),
    inSage: typeof raw.in_sage === 'boolean' ? raw.in_sage : null,
    inStock: numberOf(raw.in_stock),
    allocated: numberOf(raw.allocated),
    free: numberOf(raw.free),
    onOrder: numberOf(raw.on_order),
    nextDelivery: dateText(raw.next_delivery),
    website: numberOf(raw.website_stock),
    reorderLevel: numberOf(raw.reorder_level),
    details: factsOf(raw.details, isRaw(raw.sources) ? raw.sources : {}),
    purchasing: factsOf(raw.purchasing, isRaw(raw.sources) ? raw.sources : {}),
    missing: missingOf(raw.missing),
    missingReasons: missingReasonsOf(raw.missing_reasons),
  }
}

export function readProductOperations(data: unknown): ProductOperations {
  const top = isRaw(data) ? data : {}
  const body = isRaw(top.operations) ? top.operations : top
  const totals = isRaw(body.totals) ? body.totals : {}
  return {
    totals: {
      inStock: numberOf(totals.in_stock),
      allocated: numberOf(totals.allocated),
      free: numberOf(totals.free),
      onOrder: numberOf(totals.on_order),
      website: numberOf(totals.website_stock),
    },
    nextDelivery: dateText(body.next_delivery),
    variants: (Array.isArray(body.variants) ? body.variants : [])
      .map(readVariant)
      .filter((variant): variant is OperationsVariant => variant !== null),
    customPrinted: typeof body.custom_printed === 'boolean' ? body.custom_printed : null,
    sageDataAsOf: words(body.sage_data_as_of),
  }
}

// ---------------------------------------------------------------------------
// Deliveries
// ---------------------------------------------------------------------------

export interface ProductDelivery {
  id: string
  variantId: string
  variantTitle: string
  sku: string
  quantity: number | null
  receivedQuantity: number | null
  outstanding: number | null
  orderedOn: string
  expectedOn: string
  receivedOn: string
  /** The backend's status key (`expected`, `received`, `cancelled`). */
  status: string
  statusLabel: string
  late: boolean
  poNumber: string
  supplier: string
  note: string
  createdBy: string
  updatedBy: string
}

export interface ProductDeliveryList {
  items: ProductDelivery[]
  total: number
  page: number
  totalPages: number
}

function personOf(value: unknown): string {
  if (isRaw(value)) return words(value.full_name ?? value.name ?? value.email)
  return words(value)
}

export function readDelivery(raw: unknown): ProductDelivery | null {
  if (!isRaw(raw)) return null
  const id = words(raw.id)
  if (id === '') return null
  return {
    id,
    variantId: words(raw.variant_id),
    variantTitle: words(raw.variant_title),
    sku: words(raw.sku),
    quantity: numberOf(raw.quantity),
    receivedQuantity: numberOf(raw.received_quantity),
    outstanding: numberOf(raw.outstanding),
    orderedOn: words(raw.ordered_on),
    expectedOn: words(raw.expected_on),
    receivedOn: words(raw.received_on),
    status: words(raw.status).toLowerCase(),
    statusLabel: words(raw.status_label),
    late: raw.late === true,
    poNumber: words(raw.po_number),
    supplier: words(raw.supplier),
    note: words(raw.note),
    createdBy: personOf(raw.created_by),
    updatedBy: personOf(raw.updated_by),
  }
}

export function readDeliveryList(data: unknown): ProductDeliveryList {
  const top = isRaw(data) ? data : {}
  const items = (Array.isArray(top.items) ? top.items : [])
    .map(readDelivery)
    .filter((item): item is ProductDelivery => item !== null)
  return {
    items,
    total: numberOf(top.total) ?? items.length,
    page: numberOf(top.page) ?? 1,
    totalPages: numberOf(top.total_pages) ?? 1,
  }
}

/** The answer of a delivery write: the delivery (under `delivery`) and the backend's message. */
export function readDeliveryWrite(data: unknown): {
  delivery: ProductDelivery | null
  message: string
} {
  const top = isRaw(data) ? data : {}
  return { delivery: readDelivery(top.delivery), message: words(top.message) }
}

export interface ProductDeliveryParams {
  /** `expected`, `received` or `cancelled`. */
  status?: string
  variant_id?: string
  page?: number
  page_size?: number
  shop?: string
}

export interface DeliveryCreateBody {
  quantity: number
  expected_on: string
  po_number?: string
  supplier?: string
  note?: string
  shop?: string
}

export interface DeliveryUpdateBody {
  /** The TOTAL received so far (not just this arrival). */
  received_quantity?: number
  received_on?: string
  /** `received` closes it short; the backend's own words. */
  status?: string
  shop?: string
}
