import { useQuery } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'

/** Every scheduled job (`GET /cron-jobs`), asked for when the page opens; the log of a job is its own call. */
export function useCronJobs() {
  const query = useQuery({
    queryKey: ['cron-jobs', 'list'],
    queryFn: () => api.cronJobs.list(),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  })
  return {
    data: query.data ?? null,
    jobs: query.data?.jobs ?? [],
    isPending: query.isPending,
    isFetching: query.isFetching,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}
