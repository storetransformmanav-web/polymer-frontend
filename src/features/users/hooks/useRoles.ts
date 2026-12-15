import { useQuery } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { useMemo } from 'react'
import { isHrUserRole, useIsHr } from '../../../hooks/useAccess.ts'
import { api } from '../../../lib/api/endpoints.ts'

/**
 * The roles a user can have (their names feed the role filter and the create
 * form). They change rarely, so they're kept for five minutes. An `hr` user is only offered
 * Driver, Office and Warehouse Staff, so they can only filter by, see and add those.
 */
export function useRoles() {
  const isHr = useIsHr()
  const query = useQuery({
    queryKey: ['roles'],
    queryFn: api.roles.list,
    staleTime: 5 * 60_000,
  })

  const all = query.data
  const roles = useMemo(
    () => (isHr ? (all ?? []).filter(isHrUserRole) : (all ?? [])),
    [all, isHr],
  )

  return {
    roles,
    isPending: query.isPending,
    error: query.isError ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}
