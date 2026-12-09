import type { ProductListItem } from '../../../lib/api/endpoints.ts'
import type { BadgeTone } from '../../../components/ui/Badge.tsx'
import { formatPrice } from '../../../lib/format.ts'

/** "£170.00" when min and max match, otherwise "£10.00 – £12.00". */
export function formatRange(
  min: string | null | undefined,
  max: string | null | undefined,
  currency: string | null | undefined,
): string {
  const low = formatPrice(min, currency)
  const high = formatPrice(max, currency)
  return low === high || high === '—' ? low : `${low} – ${high}`
}

export function formatPriceRange(product: ProductListItem): string {
  return formatRange(product.price_min, product.price_max, product.currency)
}

const STATUS_TONES: Record<string, BadgeTone> = {
  ACTIVE: 'success',
  DRAFT: 'neutral',
  ARCHIVED: 'danger',
  UNLISTED: 'warning',
}

export function statusTone(status: string | null | undefined): BadgeTone {
  return (status && STATUS_TONES[status.toUpperCase()]) || 'neutral'
}

/** "ACTIVE" → "Active"; unknown/empty values pass through safely. */
export function statusLabel(status: string | null | undefined): string {
  if (!status) return 'Unknown'
  return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()
}

/**
 * Plain text from Shopify's description HTML. DOMParser builds an inert
 * document (no scripts run, nothing loads), and we only read its text — so
 * the HTML never reaches the page as markup.
 */
export function htmlToText(html: string | null | undefined): string {
  if (!html) return ''
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
  const doc = new DOMParser().parseFromString(withBreaks, 'text/html')
  // textContent would include the *code* inside <script>/<style>; drop those first.
  doc
    .querySelectorAll('script, style, noscript, template')
    .forEach((node) => node.remove())
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim()
}

export { safeUrl } from '../../../lib/safeUrl.ts'

/**
 * A heads-up for an image address the store won't take: Shopify doesn't accept
 * SVG as a product image, and placeholder services such as placehold.co answer with
 * an SVG unless the address ends in a raster extension (.png, .jpg …). Null when the
 * address looks fine. Only a hint — it never blocks anything.
 */
export function svgImageWarning(address: string): string | null {
  let url: URL
  try {
    url = new URL(address.trim())
  } catch {
    return null
  }
  const path = url.pathname.toLowerCase()
  const raster = /\.(png|jpe?g|gif|webp|avif|heic|tiff?)$/.test(path)
  const isSvg = path.endsWith('.svg')
  const placeholder =
    url.hostname === 'placehold.co' || url.hostname.endsWith('.placehold.co')
  if (!isSvg && !(placeholder && !raster)) return null
  return `This address gives an SVG, which the store doesn't accept as a product image. Use a .png or .jpg address${
    placeholder
      ? ' (for placehold.co add .png, e.g. https://placehold.co/600x600.png?text=Bag)'
      : ''
  }.`
}

/** The public store the SEO card's "Open public store" link points at. */
const STOREFRONT_ORIGIN = 'https://polymeruk.com'

/**
 * A product's lock page in Lock Management (`/locks/<handle>`), or null when it has no handle. The
 * address is written here, not imported, because Lock Management already opens product pages and
 * the two features must not depend on each other.
 */
export function lockPagePath(handle: string | null | undefined): string | null {
  const name = (handle ?? '').trim()
  return name ? `/locks/${encodeURIComponent(name)}` : null
}

/**
 * When a list row was created: the answer's `created_at` when it is a date, else
 * `shopify_created_at`; null when neither is.
 */
export function productCreatedAt(product: {
  created_at?: unknown
  shopify_created_at?: string | null
}): string | null {
  for (const value of [product.created_at, product.shopify_created_at]) {
    if (typeof value === 'string' && value.trim() && !Number.isNaN(Date.parse(value))) {
      return value
    }
  }
  return null
}

/**
 * Who created a list row, as the answer names them: `created_by` as text, or a user object's
 * `full_name`, `name`, first + last name or `email`; '' when it says nothing usable.
 */
export function productCreatedBy(product: { created_by?: unknown }): string {
  return personName(product.created_by)
}

/** When a list row was last updated: `last_updated_at` when it is a date; null otherwise. */
export function productLastUpdatedAt(product: {
  last_updated_at?: unknown
}): string | null {
  const value = product.last_updated_at
  return typeof value === 'string' && value.trim() && !Number.isNaN(Date.parse(value))
    ? value
    : null
}

/** Who (or which app) last updated a list row — `last_updated_by` as the answer names it. */
export function productLastUpdatedBy(product: { last_updated_by?: unknown }): string {
  return personName(product.last_updated_by)
}

function personName(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ''
  const user = value as Record<string, unknown>
  const text = (key: string) => (typeof user[key] === 'string' ? user[key].trim() : '')
  const joined = [text('first_name'), text('last_name')].filter(Boolean).join(' ')
  return text('full_name') || text('name') || joined || text('email')
}

/**
 * The SKUs a list row carries, as one text ("SKU-1, SKU-2"), or '' when it carries none. A SKU is a
 * variant's, so the row may hold one (`sku`) or several (`skus`); a value of another kind is
 * ignored, so an unexpected answer can never fail the list.
 */
export function productSkus(product: Pick<ProductListItem, 'sku' | 'skus'>): string {
  const found: string[] = []
  const add = (value: unknown) => {
    if (typeof value !== 'string') return
    const text = value.trim()
    if (text && !found.includes(text)) found.push(text)
  }
  add(product.sku)
  if (Array.isArray(product.skus)) product.skus.forEach(add)
  else add(product.skus)
  return found.join(', ')
}

/**
 * The product's page on the public store — `https://polymeruk.com/products/<handle>` — or null
 * when it has no handle. The handle (the product's URL name) is the only part taken from the data.
 */
export function storefrontProductUrl(handle: string | null | undefined): string | null {
  const name = (handle ?? '').trim()
  return name ? `${STOREFRONT_ORIGIN}/products/${encodeURIComponent(name)}` : null
}

/**
 * The address of a product's page in the Shopify admin —
 * `https://admin.shopify.com/store/<store>/products/<shopify id>` — or null when it
 * can't be worked out (no store address on the row, or an id that isn't a plain
 * positive number). The store name is the part of its `*.myshopify.com` address
 * before that suffix, and nothing else from the data is put in the link.
 */
export function shopifyAdminProductUrl(
  shop: { domain?: string | null } | null | undefined,
  shopifyId: number | null | undefined,
): string | null {
  const match = /^([a-z0-9][a-z0-9-]*)\.myshopify\.com$/i.exec(
    (shop?.domain ?? '').trim(),
  )
  if (!match || !Number.isSafeInteger(shopifyId) || (shopifyId as number) <= 0)
    return null
  return `https://admin.shopify.com/store/${match[1].toLowerCase()}/products/${shopifyId}`
}
