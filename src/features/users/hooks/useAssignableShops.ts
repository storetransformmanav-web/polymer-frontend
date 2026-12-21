import { useQuery } from '@tanstack/react-query'
import { shopLabel, shopValue } from '../../../app/store/shopSlice.ts'
import type { SelectOption } from '../../../components/ui/SelectField.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'

/**
 * The stores that may be given to a user (`GET /shops?assignable=true`), as dropdown choices whose
 * value is the store's key. Asked for only while `enabled` (the import window is open), kept 5 min.
 */
export function useAssignableShops(enabled: boolean) {
  const query = useQuery({
    queryKey: ['shops', 'assignable'],
    queryFn: () => api.shops.list({ assignable: true }),
    enabled,
    staleTime: 5 * 60_000,
  })
  const options: SelectOption[] = (query.data ?? []).map((shop) => ({
    value: shopValue(shop),
    label: shopLabel(shop),
  }))
  return {
    options,
    isLoading: query.isLoading,
    error: query.error ? toUserMessage(query.error) : null,
  }
}
