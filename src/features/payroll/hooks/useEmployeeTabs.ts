import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

export interface EmployeeTab {
  id: string
  /** The person's name; null until it is known (opened from a bare address). */
  name: string | null
  /** The period it was last looked at (`?period=month&month=2026-12`), so switching back keeps it. */
  search: string
}

/** How many opened employees the strip keeps — the oldest is dropped past this. */
const MAX_TABS = 10
const KEY = ['employee-tabs']
const NO_TABS: EmployeeTab[] = []

/**
 * The strip of opened employees. Kept in the query cache, so visiting another page and coming
 * back leaves the tabs open. Memory only: gone on a page refresh, and cleared with the cache when
 * the session ends (they carry people's names).
 */
export function useEmployeeTabs() {
  const queryClient = useQueryClient()
  const { data: tabs } = useQuery({
    queryKey: KEY,
    queryFn: () => NO_TABS,
    initialData: NO_TABS,
    enabled: false,
    gcTime: Infinity,
  })
  const setTabs = useCallback(
    (change: (current: EmployeeTab[]) => EmployeeTab[]) => {
      queryClient.setQueryData<EmployeeTab[]>(KEY, (current = NO_TABS) => change(current))
    },
    [queryClient],
  )

  /** Adds the tab if it is new, else remembers the period now on screen. */
  const openTab = useCallback(
    (id: string, search: string) => {
      setTabs((current) =>
        current.some((tab) => tab.id === id)
          ? current.map((tab) => (tab.id === id ? { ...tab, search } : tab))
          : [...current, { id, name: null, search }].slice(-MAX_TABS),
      )
    },
    [setTabs],
  )

  /** Names a tab that is there; it never adds one, so a closed tab stays closed. */
  const nameTab = useCallback(
    (id: string, name: string) => {
      setTabs((current) =>
        current.some((tab) => tab.id === id && tab.name !== name)
          ? current.map((tab) => (tab.id === id ? { ...tab, name } : tab))
          : current,
      )
    },
    [setTabs],
  )

  const closeTab = useCallback(
    (id: string) => setTabs((current) => current.filter((tab) => tab.id !== id)),
    [setTabs],
  )
  const clearTabs = useCallback(() => setTabs(() => NO_TABS), [setTabs])

  return { tabs, openTab, nameTab, closeTab, clearTabs }
}
