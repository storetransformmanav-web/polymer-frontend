import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { useUserTabs } from './useUserTabs.ts'

describe('the open user tabs', () => {
  it('stay open after the page is left, and go when the session cache is cleared', async () => {
    const client = new QueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const tab = { id: 'u-1', name: 'Alex Morgan', email: 'alex@example.com' }
    const first = renderHook(() => useUserTabs(), { wrapper })
    act(() => first.result.current.openTab(tab))
    await waitFor(() => expect(first.result.current.tabs).toHaveLength(1))
    first.unmount()

    const again = renderHook(() => useUserTabs(), { wrapper })
    expect(again.result.current.tabs).toEqual([tab])
    again.unmount()

    client.clear()
    const after = renderHook(() => useUserTabs(), { wrapper })
    expect(after.result.current.tabs).toEqual([])
  })
})
