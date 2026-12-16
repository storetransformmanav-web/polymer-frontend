import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { AreaAccess } from '../../../lib/api/rolePermissions.ts'

/**
 * Every role with its permissions (`GET /roles`) and the permission areas (`features`): the Add role
 * step "Permissions" and each role's permissions window read them. Asked for only when one is open.
 * `staleTime` 0 reads a role's current access every time its window opens; the Add role step passes a
 * longer time, since it only needs the list of areas, so going Back and Next asks nothing again.
 */
export function useRoleCatalog(enabled: boolean, staleTime = 0) {
  const query = useQuery({
    queryKey: ['roles', 'permissions'],
    queryFn: api.roles.catalog,
    enabled,
    staleTime,
  })
  return {
    roles: query.data?.roles ?? [],
    features: query.data?.features ?? [],
    isLoading: enabled && query.isPending,
    error: query.isError ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}

/**
 * Saves the changed areas of one role, one `PATCH /roles/{name}/permissions/{area}` each, in turn.
 * Never retried. It stops at the first refusal (the backend's message is shown, and what was already
 * saved stays saved); the cached roles and users are marked stale either way.
 */
export function useSaveRoleAreas() {
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: async (request: {
      role: string
      areas: { area: string; access: Partial<AreaAccess> }[]
    }) => {
      let message = ''
      try {
        for (const { area, access } of request.areas) {
          const answer = await api.roles.setPermission(request.role, area, access)
          message = answer.message || message
        }
      } finally {
        // Marked stale, not read now: nothing on screen shows these, and each is read again the
        // next time it is opened.
        for (const queryKey of [['roles'], ['user-details'], ['users']]) {
          void client.invalidateQueries({ queryKey, refetchType: 'none' })
        }
      }
      return { message }
    },
    retry: false,
  })
  return {
    save: mutation.mutateAsync,
    isSaving: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}
