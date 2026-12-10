import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'

/**
 * The signed-in person's own leave (`GET /hr/leave/me?year=`): balances, every request of the year
 * and the leave types. Asked for when the page opens or the year changes; the previous year's rows
 * stay on screen while the next one loads.
 */
export function useMyLeave(year: number) {
  const query = useQuery({
    queryKey: ['leave', 'me', year],
    queryFn: () => api.hr.myLeave(year),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  return {
    data: query.data ?? null,
    isPending: query.isPending,
    isFetching: query.isFetching,
    isShowingPrevious: query.isPlaceholderData,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}
