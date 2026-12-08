import { useQuery } from '@tanstack/react-query'
import { ApiError, toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { SalesOverviewParams } from '../../../lib/api/salesOverview.ts'

/** The most products the API's documentation says one list can hold (`top`). */
export const SALES_MAX_TOP = 50

/**
 * The longer product lists behind "View all": the same report, period and store, asked for with
 * `top` = every product in the group (`wanted`, the card's count), so the whole list shows. Should
 * the API refuse a `top` that large (400 / 422), it is asked again with its documented most, 50.
 * Nothing is requested until a list is opened.
 */
export function useFullSalesLists(
  params: SalesOverviewParams,
  enabled: boolean,
  wanted: number = SALES_MAX_TOP,
) {
  const top = Math.max(SALES_MAX_TOP, Math.ceil(wanted))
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
