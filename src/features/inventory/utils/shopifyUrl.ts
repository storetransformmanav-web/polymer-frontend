/**
 * The product's page in the Shopify admin, opened as from Inventory
 * (`https://admin.shopify.com/store/<store>/products/<id>?fromInventory=true`), or null when the
 * store or the product's Shopify id is unknown. The store name is the part of the store's
 * `*.myshopify.com` address before that suffix; the id must be digits only, so nothing else from
 * the data can end up in the link.
 */
export function shopifyAdminInventoryProductUrl(
  shop: { domain?: string | null } | null | undefined,
  shopifyProductId: number | string | null | undefined,
): string | null {
  const store = /^([a-z0-9][a-z0-9-]*)\.myshopify\.com$/i.exec(
    (shop?.domain ?? '').trim(),
  )
  const id = String(shopifyProductId ?? '').trim()
  if (!store || !/^[1-9]\d{0,18}$/.test(id)) return null
  return `https://admin.shopify.com/store/${store[1].toLowerCase()}/products/${id}?fromInventory=true`
}
