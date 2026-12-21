import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { useEmployeeTabs } from './useEmployeeTabs.ts'

describe('the open employee tabs', () => {
  it('stay open after the page is left, and go when the session cache is cleared', async () => {
    const client = new QueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const first = renderHook(() => useEmployeeTabs(), { wrapper })
    act(() => first.result.current.openTab('u-1', '?period=month&month=2026-12'))
    act(() => first.result.current.nameTab('u-1', 'Alex Morgan'))
    await waitFor(() => expect(first.result.current.tabs).toHaveLength(1))
    first.unmount()

    const again = renderHook(() => useEmployeeTabs(), { wrapper })
    expect(again.result.current.tabs).toEqual([
      { id: 'u-1', name: 'Alex Morgan', search: '?period=month&month=2026-12' },
    ])
    again.unmount()

    client.clear()
    const after = renderHook(() => useEmployeeTabs(), { wrapper })
    expect(after.result.current.tabs).toEqual([])
  })
})
