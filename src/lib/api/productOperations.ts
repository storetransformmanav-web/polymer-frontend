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
  /** The details and purchasing blocks exactly as sent (null stays null): what the edit boxes start from. */
  values: Record<string, unknown>
  /** The supplier code in the purchasing block (a code, or a record that has one); empty when none. */
  supplierCode: string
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

/** An object value in words: a size as "300 × 200 × 100", else its name / code / title. */
function objectText(value: unknown): string {
  if (!isRaw(value)) return words(value)
  const length = value.length ?? value.length_mm
  const width = value.width ?? value.width_mm
  const height = value.height ?? value.height_mm
  if (length !== undefined && width !== undefined && height !== undefined) {
    return [length, width, height].map(words).join(' × ')
  }
  const name = words(value.name ?? value.title ?? value.label ?? value.sku)
  const code = words(value.code ?? value.sku)
  if (name !== '' && code !== '' && name !== code) return `${name} (${code})`
  return name || code
}

/** Values of a block (scalars, lists, sizes and named records), in the order the backend sent them. */
function factsOf(block: unknown, sources: Raw = {}): OperationsFact[] {
  if (!isRaw(block)) return []
  const facts: OperationsFact[] = []
  for (const [key, value] of Object.entries(block)) {
    const source = words(sources[key])
    if (typeof value === 'boolean') {
      facts.push({ key, value: value ? 'Yes' : 'No', source })
    } else if (Array.isArray(value)) {
      const list = value.map(objectText).filter(Boolean)
      if (list.length > 0) facts.push({ key, value: list.join(', '), source })
    } else if (isRaw(value)) {
      const text = objectText(value)
      if (text !== '') facts.push({ key, value: text, source })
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
}

/** One field of the details / purchasing blocks, as `GET /product-details/fields` describes it. */
export interface DetailField {
  key: string
  label: string
  group: string
  section: string
  unit: string
  help: string
  type: string
  editable: boolean
  /** `operations` = the operations PATCH, `product` = `PUT /products/{id}`, empty = never typed. */
  editedIn: string
  patchKey: string
  choices: { value: string; label: string }[]
  costs: boolean
  optional: boolean
  /** The backend's limits for an edit box (all optional). */
  limits: DetailLimits
  /** Where the choices come from for a picker field (`GET /api/suppliers?search=`); not used by a box. */
  picker: string
  /** `case` / `pack` when the field is about one of them. */
  appliesTo: string
  /** The client's own wording of the field (hover text). */
  clientRef: string
  clientField: string
  clientDescription: string
  clientNote: string
}

export interface DetailLimits {
  min: number | null
  greaterThan: number | null
  max: number | null
  decimalPlaces: number | null
  maxLength: number | null
  maxItems: number | null
  pattern: string
  patternHint: string
}

export interface DetailFields {
  groups: { key: string; label: string; section: string; note: string }[]
  fields: DetailField[]
  sources: Record<string, string>
  canEdit: boolean
  canSeeCosts: boolean
}

function readLimits(value: unknown): DetailLimits {
  const raw = isRaw(value) ? value : {}
  return {
    min: numberOf(raw.min),
    greaterThan: numberOf(raw.greater_than),
    max: numberOf(raw.max),
    decimalPlaces: numberOf(raw.decimal_places),
    maxLength: numberOf(raw.max_length),
    maxItems: numberOf(raw.max_items),
    pattern: words(raw.pattern),
    patternHint: words(raw.pattern_hint),
  }
}

/** `GET /product-details/fields` — the labels, groups, types and choices the backend defines. */
export function readDetailFields(data: unknown): DetailFields {
  const outer = isRaw(data) ? data : {}
  // The real answer is `{ code, status, message, fields: { groups, fields, sources, can_edit, … } }`.
  const top = isRaw(outer.fields) ? outer.fields : outer
  const list = (value: unknown) => (Array.isArray(value) ? value : [])
  const fields: DetailField[] = []
  for (const item of list(top.fields)) {
    if (!isRaw(item) || words(item.key) === '') continue
    fields.push({
      key: words(item.key),
      label: words(item.label),
      group: words(item.group),
      section: words(item.section),
      unit: words(item.unit),
      help: words(item.help),
      type: words(item.type),
      editable: item.editable === true,
      editedIn: words(item.edited_in),
      patchKey: words(item.patch_key),
      choices: list(item.choices)
        .filter(isRaw)
        .map((c) => ({ value: words(c.value), label: words(c.label) })),
      costs: item.costs === true,
      optional: item.optional === true,
      limits: readLimits(item.limits),
      picker: words(item.picker),
      appliesTo: words(item.applies_to),
      clientRef: words(item.client_ref),
      clientField: words(item.client_field),
      clientDescription: words(item.client_description),
      clientNote: words(item.client_note),
    })
  }
  const sources: Record<string, string> = {}
  if (isRaw(top.sources)) {
    for (const [key, value] of Object.entries(top.sources)) sources[key] = words(value)
  } else {
    for (const item of list(top.sources)) {
      if (isRaw(item) && words(item.value ?? item.key) !== '') {
        sources[words(item.value ?? item.key)] = words(item.label)
      }
    }
  }
  return {
    groups: list(top.groups)
      .filter(isRaw)
      .map((g) => ({
        key: words(g.key),
        label: words(g.label),
        section: words(g.section),
        note: words(g.note),
      })),
    fields,
    sources,
    canEdit: top.can_edit === true,
    canSeeCosts: top.can_see_costs === true,
  }
}

/** `case_quantity` → "Case quantity"; a name already written in words is kept. */
export function plainName(name: string): string {
  return /^[a-z0-9]+(_[a-z0-9]+)*$/.test(name) ? fieldLabel(name) : name
}

function dateText(value: unknown): string {
  if (isRaw(value)) return words(value.expected_on ?? value.date)
  return words(value)
}

function supplierCodeOf(purchasing: unknown): string {
  if (!isRaw(purchasing)) return ''
  const supplier = purchasing.supplier
  if (isRaw(supplier)) return words(supplier.code ?? supplier.account_ref ?? supplier.ref)
  return words(supplier ?? purchasing.supplier_code)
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
    values: {
      ...(isRaw(raw.details) ? raw.details : {}),
      ...(isRaw(raw.purchasing) ? raw.purchasing : {}),
    },
    supplierCode: supplierCodeOf(raw.purchasing),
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

/** The body of `PATCH /products/{id}/operations/{variant_id}`: only changed fields, by each field's `patch_key`. */
export type OperationsPatchBody = Record<string, unknown>

/** The answer of that PATCH: the whole variant under `variant`, and a message. */
export function readOperationsWrite(data: unknown): {
  variant: OperationsVariant | null
  message: string
} {
  const top = isRaw(data) ? data : {}
  const body = isRaw(top.operations) ? top.operations : top
  return {
    variant: readVariant(body.variant ?? top.variant),
    message: words(top.message),
  }
}
