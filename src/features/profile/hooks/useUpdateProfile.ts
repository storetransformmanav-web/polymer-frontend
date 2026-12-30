import { useMutation, useQueryClient } from '@tanstack/react-query'
import { sessionNameChanged } from '../../../app/store/authSlice.ts'
import { useAppDispatch } from '../../../app/store/hooks.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api, type Profile, type ProfileUpdateBody } from '../../../lib/api/endpoints.ts'

/**
 * Updates the signed-in person's own profile (`PUT /hr/profile`). The moment the server confirms,
 * the updated profile it answers with replaces the cached one (so the page is right with no
 * loader), and the profile is then re-read quietly so what the backend worked out itself is true.
 * A write is never retried automatically; a refusal comes back as the backend's own message.
 */
export function useUpdateProfile() {
  const queryClient = useQueryClient()
  const dispatch = useAppDispatch()

  const mutation = useMutation({
    mutationFn: (body: ProfileUpdateBody) => api.hr.updateProfile(body),
    onSuccess: (result) => {
      if (result.profile) {
        queryClient.setQueryData<Profile>(['profile'], result.profile)
        // The sidebar and the top bar read the signed-in name from the session, not the profile.
        const name =
          result.profile.full_name?.trim() ||
          [result.profile.first_name, result.profile.last_name]
            .filter(Boolean)
            .join(' ')
            .trim()
        if (name) dispatch(sessionNameChanged({ full_name: name }))
      }
      void queryClient.invalidateQueries({ queryKey: ['profile'] })
    },
  })

  return {
    update: mutation.mutateAsync,
    isUpdating: mutation.isPending,
    error: mutation.isError ? toUserMessage(mutation.error) : null,
  }
}
