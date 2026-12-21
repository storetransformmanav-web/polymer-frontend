import { useQuery } from '@tanstack/react-query'
import { api } from '../../../lib/api/endpoints.ts'

/**
 * The leave types with their colours (the same `GET /hr/leave/me` read as HRMS → Settings' Leave
 * Types card, and the same cache key), asked only when the period on screen has a leave day.
 */
export function useLeaveColours(enabled: boolean) {
  const query = useQuery({
    queryKey: ['hr-leave-types'],
    queryFn: () => api.hr.leaveTypes(),
    staleTime: 5 * 60_000,
    enabled,
  })
  return query.data ?? []
}
