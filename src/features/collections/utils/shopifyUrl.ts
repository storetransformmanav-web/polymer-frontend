/**
 * A collection's page in the Shopify admin (`https://admin.shopify.com/store/<store>/collections/<id>`),
 * or null when the store or the Shopify id is unknown. The store name is the part of the store's
 * `*.myshopify.com` address before that suffix, and nothing else from the data goes in the link.
 */
export function shopifyAdminCollectionUrl(
  shop: { domain?: string | null } | null | undefined,
  shopifyId: number | null | undefined,
): string | null {
  const match = /^([a-z0-9][a-z0-9-]*)\.myshopify\.com$/i.exec(
    (shop?.domain ?? '').trim(),
  )
  if (!match || !Number.isSafeInteger(shopifyId) || (shopifyId as number) <= 0)
    return null
  return `https://admin.shopify.com/store/${match[1].toLowerCase()}/collections/${shopifyId}`
}

const STOREFRONT_ORIGIN = 'https://polymeruk.com'

/**
 * The collection's page on the public store — `https://polymeruk.com/collections/<handle>` — or
 * null when it has no handle. The handle (the collection's URL name) is the only part taken from
 * the data, as one URL-encoded path segment.
 */
export function storefrontCollectionUrl(
  handle: string | null | undefined,
): string | null {
  const name = (handle ?? '').trim()
  return name ? `${STOREFRONT_ORIGIN}/collections/${encodeURIComponent(name)}` : null
}
