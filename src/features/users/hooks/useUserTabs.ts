import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

export interface UserTab {
  id: string
  /** The person's name; null until it is known (opened from a bare URL). */
  name: string | null
  email: string | null
}

/** How many opened users the strip keeps — the oldest is dropped past this. */
const MAX_TABS = 10
const KEY = ['user-tabs']
const NO_TABS: UserTab[] = []

/**
 * The strip of opened users. Kept in the query cache, so visiting another page and coming back
 * leaves the tabs open. Memory only: gone on a page refresh, and cleared with the cache when the
 * session ends (they carry names and emails).
 */
export function useUserTabs() {
  const queryClient = useQueryClient()
  const { data: tabs } = useQuery({
    queryKey: KEY,
    queryFn: () => NO_TABS,
    initialData: NO_TABS,
    enabled: false,
    gcTime: Infinity,
  })
  const setTabs = useCallback(
    (change: (current: UserTab[]) => UserTab[]) => {
      queryClient.setQueryData<UserTab[]>(KEY, (current = NO_TABS) => change(current))
    },
    [queryClient],
  )

  /** Adds the tab if it is new; fills in a name that was not known before. */
  const openTab = useCallback(
    (tab: UserTab) => {
      setTabs((current) => {
        const existing = current.find((item) => item.id === tab.id)
        if (!existing) return [...current, tab].slice(-MAX_TABS)
        if (existing.name || !tab.name) return current
        return current.map((item) => (item.id === tab.id ? { ...item, ...tab } : item))
      })
    },
    [setTabs],
  )

  const closeTab = useCallback(
    (id: string) => setTabs((current) => current.filter((tab) => tab.id !== id)),
    [setTabs],
  )
  const clearTabs = useCallback(() => setTabs(() => NO_TABS), [setTabs])

  return { tabs, openTab, closeTab, clearTabs }
}
