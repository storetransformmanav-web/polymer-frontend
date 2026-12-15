import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { AreaAccess } from '../../../lib/api/rolePermissions.ts'

/**
 * Every role with its permissions and the permission areas (`GET /roles`), for the Permissions
 * editor on a user's page. Asked for only once someone starts editing (`enabled`).
 */
export function useRolePermissions(enabled: boolean) {
  const query = useQuery({
    queryKey: ['roles', 'permissions'],
    queryFn: api.roles.catalog,
    enabled,
    staleTime: 0,
  })
  return {
    roles: query.data?.roles ?? [],
    features: query.data?.features ?? [],
    isLoading: enabled && query.isPending,
    error: query.isError ? toUserMessage(query.error) : null,
  }
}

/**
 * Saves a role's permissions (`PUT /roles/{role}`): it changes every user with that role. Never
 * retried. On success the roles and the opened users are read again, so the screens show what the
 * backend now says.
 */
export function useSaveRolePermissions() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (request: {
      role: string
      permissions: Record<string, Partial<AreaAccess>>
    }) => api.roles.savePermissions(request.role, request.permissions),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['roles'] }),
        queryClient.invalidateQueries({ queryKey: ['user-details'] }),
        queryClient.invalidateQueries({ queryKey: ['users'] }),
      ])
    },
  })
  return {
    save: mutation.mutateAsync,
    isSaving: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}
