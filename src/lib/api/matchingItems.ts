/**
 * The "Does product have a matching item?" field (`matching_items`, type `items`): the products
 * chosen as this variant's matching lid / base, and the picker's answer
 * (`GET /product-details/variants?search=`). Read leniently — the answers' exact field names are
 * not fixed in the documentation, so several likely names are tried for each value.
 */

export interface MatchingItem {
  /** The variant's id: what `matching_variant_ids` carries. */
  id: string
  /** What to show for it (the product and variant names, else the SKU). */
  label: string
  sku: string
}

const isRaw = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const text = (value: unknown): string =>
  typeof value === 'string'
    ? value.trim()
    : typeof value === 'number'
      ? String(value)
      : ''

function first(raw: Record<string, unknown>, names: string[]): string {
  for (const name of names) {
    const found = text(raw[name])
    if (found !== '') return found
  }
  return ''
}

function itemOf(value: unknown): MatchingItem | null {
  if (typeof value === 'string' || typeof value === 'number') {
    const id = text(value)
    return id === '' ? null : { id, label: id, sku: '' }
  }
  if (!isRaw(value)) return null
  const id = first(value, ['variant_id', 'id', 'value'])
  if (id === '') return null
  const sku = first(value, ['sku', 'stock_code'])
  const product = first(value, [
    'product_title',
    'product_name',
    'title',
    'name',
    'label',
  ])
  const variant = first(value, ['variant_title', 'variant_name'])
  const label =
    [
      product,
      variant && variant !== product && variant !== 'Default Title' ? variant : '',
    ]
      .filter(Boolean)
      .join(' – ') ||
    sku ||
    id
  return { id, label, sku }
}

/** The products chosen now, from the value the operations answer carries (a list; empty = "No"). */
export function readMatchingItems(value: unknown): MatchingItem[] {
  const list = Array.isArray(value)
    ? value
    : isRaw(value)
      ? (['items', 'variants', 'products'] as const).flatMap((name) => {
          const inner = value[name]
          return Array.isArray(inner) ? inner : []
        })
      : []
  const seen = new Set<string>()
  const out: MatchingItem[] = []
  for (const entry of list) {
    const item = itemOf(entry)
    if (item && !seen.has(item.id)) {
      seen.add(item.id)
      out.push(item)
    }
  }
  return out
}

/**
 * The picker's answer. The real one is `{ code, status, message, variants: { items: [...], total } }`;
 * a bare list, or the list under `items` / `variants` / `results` / `products` (also inside `result`),
 * is accepted too.
 */
export function readMatchingOptions(data: unknown): MatchingItem[] {
  if (Array.isArray(data)) return readMatchingItems(data)
  if (!isRaw(data)) return []
  const inner = isRaw(data.result) ? data.result : data
  for (const name of ['variants', 'items', 'results', 'products']) {
    const found = inner[name]
    if (Array.isArray(found)) return readMatchingItems(found)
    if (isRaw(found) && Array.isArray(found.items)) return readMatchingItems(found.items)
  }
  return []
}
