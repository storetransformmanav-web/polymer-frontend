import { useQuery } from '@tanstack/react-query'
import { api } from '../../../lib/api/endpoints.ts'
import type { ShopifyFields } from '../../../lib/api/shopifyFields.ts'

const NONE: ShopifyFields = { product: [], variant: [] }

/**
 * The store's custom fields for the metafield dropdowns (`GET /product-details/shopify-fields`),
 * asked only when an editor that needs them is open (`enabled`), kept 5 minutes. A refusal or a
 * failure just leaves the lists empty: the forms still work with what the product already has.
 */
export function useShopifyFields(shop: string | undefined, enabled: boolean) {
  const query = useQuery({
    queryKey: ['shopify-fields', shop ?? ''],
    queryFn: () => api.products.shopifyFields(shop),
    staleTime: 5 * 60_000,
    enabled,
    retry: false,
  })
  return { fields: query.data ?? NONE, isLoading: query.isLoading }
}
