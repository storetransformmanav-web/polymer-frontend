import { useQuery } from '@tanstack/react-query'
import { ApiError, toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { SalesOverviewParams } from '../../../lib/api/salesOverview.ts'

/** The least `top` asked for by "View all" (the dashboard's own lists use fewer). */
export const SALES_MAX_TOP = 50

/** The most the API now accepts for `top` (1 to 2000). */
export const SALES_TOP_LIMIT = 2000

/**
 * The longer product lists behind "View all": the same report, period and store, asked for with
 * `top` = every product in the group (`wanted`, the card's count), so the whole list shows. Should
 * the API refuse it (400 / 422), it is asked again with 50. `top` is capped at the API's 2000.
 * Nothing is requested until a list is opened.
 */
export function useFullSalesLists(
  params: SalesOverviewParams,
  enabled: boolean,
  wanted: number = SALES_MAX_TOP,
) {
  const top = Math.min(SALES_TOP_LIMIT, Math.max(SALES_MAX_TOP, Math.ceil(wanted)))
  const full: SalesOverviewParams = { ...params, top }
  const query = useQuery({
    queryKey: ['sales-overview', full],
    queryFn: async () => {
      try {
        return await api.products.salesOverview(full)
      } catch (error) {
        const refused =
          error instanceof ApiError && (error.status === 400 || error.status === 422)
        if (!refused || top === SALES_MAX_TOP) throw error
        return api.products.salesOverview({ ...params, top: SALES_MAX_TOP })
      }
    },
    staleTime: 60_000,
    enabled,
  })

  return {
    overview: query.data ?? null,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}
