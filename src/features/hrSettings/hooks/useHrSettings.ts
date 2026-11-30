import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import {
  api,
  HR_SETTINGS_YEAR_MAX,
  HR_SETTINGS_YEAR_MIN,
} from '../../../lib/api/endpoints.ts'
import { currentUkYear } from '../utils/format.ts'

/**
 * The settings page (`GET /hr/settings?year=`): one call for everything. It opens on this year in
 * the UK; only the holidays change with the year, and the page stays on screen while another year
 * loads. Nothing is asked until the page opens.
 */
export function useHrSettings() {
  const [year, setYear] = useState(currentUkYear)
  const query = useQuery({
    queryKey: ['hr-settings', year],
    queryFn: () => api.hr.settings(year),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  })

  return {
    year,
    setYear: (next: number) =>
      setYear(Math.min(HR_SETTINGS_YEAR_MAX, Math.max(HR_SETTINGS_YEAR_MIN, next))),
    data: query.data ?? null,
    isPending: query.isPending,
    isFetching: query.isFetching,
    isShowingPrevious: query.isPlaceholderData,
    /** The latest request's problem, also when an older answer is still on screen. */
    error: query.isError ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}
