import { useQuery } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'

/** Most orders of one variant shown in its accordion (the API's largest page). */
export const VARIANT_ORDERS_LIMIT = 100

interface Period {
  date_from: string
  date_to: string
}

/**
 * The orders of one variant for the period the Sales History tab covers
 * (`GET /products/{id}/sales/orders?variant_id=`). Asked only while its row is open.
 */
export function useVariantOrders(
  productId: string,
  variantId: string,
  shop: string | undefined,
  period: Period,
) {
  const query = useQuery({
    queryKey: [
      'product-sales-orders',
      productId,
      'variant',
      variantId,
      period,
      shop ?? '',
    ],
    queryFn: () =>
      api.products.salesOrders(productId, {
        variant_id: variantId,
        date_from: period.date_from,
        date_to: period.date_to,
        ...(shop ? { shop } : {}),
        page: 1,
        page_size: VARIANT_ORDERS_LIMIT,
      }),
    staleTime: 30_000,
  })
  return {
    result: query.data ?? null,
    isLoading: query.isPending,
    error: query.isError ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}
