import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  api,
  type HrGeneralBody,
  type HrHoliday,
  type HrHolidayBody,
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
    // Working days, hours and holidays change what attendance shows: read it again next time.
    void client.invalidateQueries({ queryKey: ['attendance'] })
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

/** A year's answer with the new holiday in date order; any other year is left as it is. */
function withHoliday(settings: HrSettings, holiday: HrHoliday): HrSettings {
  const holidays = settings.holidays
  if (!holidays || !holiday.date.startsWith(`${holidays.year}-`)) return settings
  if (
    holidays.items.some(
      (item) => item.date === holiday.date && item.name === holiday.name,
    )
  )
    return settings
  const items = [...holidays.items, holiday].sort((a, b) => a.date.localeCompare(b.date))
  return {
    ...settings,
    holidays: {
      ...holidays,
      items,
      total: typeof holidays.total === 'number' ? holidays.total + 1 : holidays.total,
    },
  }
}

export function useAddHoliday() {
  const apply = useApply()
  return useMutation({
    mutationFn: (body: HrHolidayBody) => api.hr.addHoliday(body),
    retry: false,
    onSuccess: ({ holiday }) =>
      apply((settings) => (holiday ? withHoliday(settings, holiday) : settings)),
  })
}

export function useRenameHoliday() {
  const apply = useApply()
  return useMutation({
    mutationFn: ({ date, name }: HrHolidayBody) => api.hr.renameHoliday(date, name),
    retry: false,
    onSuccess: ({ holiday }, sent) =>
      apply((settings) => {
        const holidays = settings.holidays
        if (!holidays) return settings
        return {
          ...settings,
          holidays: {
            ...holidays,
            items: holidays.items.map((item) =>
              item.date === sent.date
                ? { ...item, name: holiday?.name ?? sent.name }
                : item,
            ),
          },
        }
      }),
  })
}

/** A year's answer without the holiday on this date; a year that never had it is untouched. */
function withoutHoliday(settings: HrSettings, date: string): HrSettings {
  const holidays = settings.holidays
  if (!holidays) return settings
  const items = holidays.items.filter((item) => item.date !== date)
  const removed = holidays.items.length - items.length
  if (removed === 0) return settings
  return {
    ...settings,
    holidays: {
      ...holidays,
      items,
      total:
        typeof holidays.total === 'number' ? holidays.total - removed : holidays.total,
    },
  }
}

export function useDeleteHoliday() {
  const apply = useApply()
  return useMutation({
    mutationFn: (date: string) => api.hr.deleteHoliday(date),
    retry: false,
    onSuccess: (_answer, date) => apply((settings) => withoutHoliday(settings, date)),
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
