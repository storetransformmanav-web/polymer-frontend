/**
 * **Suppliers**: `GET /suppliers` (the picker: most used first; Sage gives only the codes, so a supplier
 * has no name until someone fills it in) and `PUT /suppliers/{code}` (adds or changes one — filled in
 * once, shown on every product of that supplier). Read leniently: a field in an unexpected form shows as
 * empty, never fails the tab. No wording is written in the app: names, counts and messages are the backend's.
 */

type Raw = Record<string, unknown>

const isRaw = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const words = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
const whole = (value: unknown): number | null => {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  if (value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export interface Supplier {
  /** The Sage account code (or a code made here). */
  code: string
  /** Empty until someone fills it in. */
  name: string
  contactName: string
  email: string
  phone: string
  leadTimeDays: number | null
  address: string
  note: string
  /** How many products use this supplier. */
  products: number | null
  updatedAt: string
}

export interface SupplierList {
  items: Supplier[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  /** How many suppliers still have no name. */
  withoutName: number | null
}

/** Query of `GET /suppliers`. */
export interface SupplierListParams {
  search?: string
  page?: number
  page_size?: number
  shop?: string
}

/** Body of `PUT /suppliers/{code}`: only what changed. */
export interface SupplierUpdateBody {
  name?: string
  contact_name?: string
  email?: string
  phone?: string
  lead_time_days?: number
}

/** The longest supplier code the API takes. */
export const SUPPLIER_CODE_MAX = 40

export function readSupplier(raw: unknown): Supplier | null {
  if (!isRaw(raw)) return null
  const code = words(raw.code)
  if (code === '') return null
  return {
    code,
    name: words(raw.name),
    contactName: words(raw.contact_name),
    email: words(raw.email),
    phone: words(raw.phone),
    leadTimeDays: whole(raw.lead_time_days),
    address: words(raw.address),
    note: words(raw.note),
    products: whole(raw.products),
    updatedAt: words(raw.updated_at),
  }
}

export function readSupplierList(data: unknown): SupplierList {
  const top = isRaw(data) ? data : {}
  const items = (Array.isArray(top.items) ? top.items : [])
    .map(readSupplier)
    .filter((item): item is Supplier => item !== null)
  const pageSize = whole(top.page_size) ?? (items.length || 25)
  const total = whole(top.total) ?? items.length
  return {
    items,
    total,
    page: whole(top.page) ?? 1,
    pageSize,
    totalPages: whole(top.total_pages) ?? Math.max(1, Math.ceil(total / pageSize)),
    withoutName: whole(top.without_name),
  }
}

/** The answer of a save: the backend's message and the supplier as it is now. */
export function readSupplierWrite(data: unknown): {
  message: string
  supplier: Supplier | null
} {
  const top = isRaw(data) ? data : {}
  return { message: words(top.message), supplier: readSupplier(top.supplier) }
}
