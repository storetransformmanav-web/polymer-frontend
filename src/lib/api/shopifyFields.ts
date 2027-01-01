/**
 * `GET /product-details/shopify-fields?shop=` — the custom fields (metafields) the store has, for
 * the dropdowns: `product[]` for a whole product, `variant[]` for a variant. Read leniently: every
 * list may be missing, and a field the backend marks `editable: false` is left out.
 */

export interface ShopifyField {
  /** The name to show the user. */
  name: string
  namespace: string
  key: string
  type: string
  /** The allowed values, when the field has a fixed list. */
  choices: string[]
  pinnedPosition: number | null
}

export interface ShopifyFields {
  product: ShopifyField[]
  variant: ShopifyField[]
}

const isRaw = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const text = (value: unknown): string =>
  typeof value === 'string'
    ? value.trim()
    : typeof value === 'number'
      ? String(value)
      : ''

function readChoices(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  for (const item of value) {
    const choice = isRaw(item) ? text(item.value ?? item.label ?? item.name) : text(item)
    if (choice !== '' && !out.includes(choice)) out.push(choice)
  }
  return out
}

function readList(value: unknown): ShopifyField[] {
  if (!Array.isArray(value)) return []
  const out: ShopifyField[] = []
  for (const item of value) {
    if (!isRaw(item) || item.editable === false) continue
    const namespace = text(item.namespace)
    const key = text(item.key)
    if (namespace === '' || key === '') continue
    const pinned = item.pinned_position
    out.push({
      name: text(item.name) || key,
      namespace,
      key,
      type: text(item.type),
      choices: readChoices(item.choices),
      pinnedPosition:
        typeof pinned === 'number' && Number.isFinite(pinned) ? pinned : null,
    })
  }
  // Shopify's own pinned order first, then the rest as sent.
  return out
    .map((field, index) => ({ field, index }))
    .sort((a, b) => {
      const pa = a.field.pinnedPosition ?? Number.MAX_SAFE_INTEGER
      const pb = b.field.pinnedPosition ?? Number.MAX_SAFE_INTEGER
      return pa - pb || a.index - b.index
    })
    .map(({ field }) => field)
}

export function readShopifyFields(data: unknown): ShopifyFields {
  const outer = isRaw(data) ? data : {}
  const top = isRaw(outer.fields) ? outer.fields : outer
  return { product: readList(top.product), variant: readList(top.variant) }
}

/** The field a namespace + key names, if the list has it. */
export function findShopifyField(
  list: ShopifyField[],
  namespace: string,
  key: string,
): ShopifyField | undefined {
  return list.find((field) => field.namespace === namespace && field.key === key)
}
