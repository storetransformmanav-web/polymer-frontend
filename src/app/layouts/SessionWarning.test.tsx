import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionGuard } from '../../hooks/useSessionGuard.ts'
import { renderWithProviders } from '../../test/renderWithProviders.tsx'
import { sessionSwitched, type Session } from '../store/authSlice.ts'
import { createAppStore } from '../store/store.ts'

const MINUTE = 60_000

function signedIn(expiresIn: number) {
  const session: Session = {
    expiresAt: new Date(Date.now() + expiresIn).toISOString(),
    idleTimeoutMinutes: 60,
    user: {
      id: 'u1',
      role: 'admin',
      email: 'admin@example.com',
      full_name: 'Test Admin',
      phone: null,
      is_active: true,
      last_login_at: null,
    },
  }
  const store = createAppStore()
  store.dispatch(sessionSwitched(session))
  return store
}

describe('the warning before a sign-out', () => {
  let warning: ReturnType<typeof useSessionGuard>['warning'] = null

  function Guard() {
    warning = useSessionGuard().warning
    return null
  }

  beforeEach(() => {
    vi.useFakeTimers()
    warning = null
  })
  afterEach(() => {
    window.localStorage.clear()
    vi.useRealTimers()
  })

  it('is shown shortly before the session ends', async () => {
    renderWithProviders(<Guard />, { store: signedIn(8 * MINUTE) })

    await act(() => vi.advanceTimersByTimeAsync(MINUTE))
    expect(warning).toBeNull()
    await act(() => vi.advanceTimersByTimeAsync(3 * MINUTE))
    expect(warning).toMatchObject({ kind: 'expiry' })
  })
})
