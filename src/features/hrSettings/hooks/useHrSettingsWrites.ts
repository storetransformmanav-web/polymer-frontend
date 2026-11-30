import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  api,
  type HrGeneralBody,
  type HrRoleScheduleBody,
  type HrSettings,
} from '../../../lib/api/endpoints.ts'

const KEY = ['hr-settings']

/**
 * What a save answered goes into every cached year at once; the settings are then read again
 * quietly, which is the authoritative copy.
 */
function useApply() {
  const client = useQueryClient()
  return (patch: (settings: HrSettings) => HrSettings) => {
    client.setQueriesData<HrSettings>({ queryKey: KEY }, (current) =>
      current ? patch(current) : current,
    )
    void client.invalidateQueries({ queryKey: KEY })
  }
}

export function useSaveRoleSchedule(role: string) {
  const apply = useApply()
  return useMutation({
    mutationFn: (body: HrRoleScheduleBody) => api.hr.saveRoleSchedule(role, body),
    retry: false,
    onSuccess: ({ role: saved }) =>
      apply((settings) => ({
        ...settings,
        roles: saved
          ? settings.roles?.map((item) => (item.role === role ? saved : item))
          : settings.roles,
      })),
  })
}

export function useSaveHrGeneral() {
  const apply = useApply()
  return useMutation({
    mutationFn: (body: HrGeneralBody) => api.hr.saveHrGeneral(body),
    retry: false,
    onSuccess: ({ general }) =>
      apply((settings) => ({ ...settings, general: general ?? settings.general })),
  })
}
