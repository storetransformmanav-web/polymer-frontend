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
