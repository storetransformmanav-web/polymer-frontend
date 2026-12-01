import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { toOrderParams, type OrderFilters } from '../../../app/store/ordersSlice.ts'
import { api, type OrderChannelParams } from '../../../lib/api/endpoints.ts'

/**
 * The sales channels for the Channel filter (`GET /orders/channels`), for the list's own dates and
 * store. Asked for only while `enabled` (the Filters grid is open), and kept while the next dates
 * or store load.
 */
export function useOrderChannels(filters: OrderFilters, enabled: boolean) {
  const { from, to, shop } = toOrderParams(filters)
  const params: OrderChannelParams = {
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(shop ? { shop } : {}),
  }
  const query = useQuery({
    queryKey: ['order-channels', params],
    queryFn: () => api.orders.channels(params),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    enabled,
  })
  return { channels: query.data ?? [], failed: query.isError }
}
