import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError, toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'

/**
 * Sends the welcome email (`POST /users/welcome-emails`) to everyone still waiting, or to the
 * given users. Never retried. Afterwards the users lists are read again, so the notice and the
 * "Welcome email not sent" tags follow what the backend now says.
 */
export function useSendWelcomeEmails() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (userIds?: string[]) => api.users.sendWelcomeEmails(userIds),
    retry: false,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })
  const error = mutation.error
    ? (error503(mutation.error) ?? toUserMessage(mutation.error))
    : null
  return {
    send: mutation.mutateAsync,
    isSending: mutation.isPending,
    error,
    reset: mutation.reset,
  }
}

/** A 503 means the server's email settings are missing; the backend's own message comes first. */
function error503(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.status !== 503) return null
  return error.message || 'The email settings on the server are missing.'
}
