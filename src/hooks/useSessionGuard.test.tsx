import { act, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { googleSignIn, SESSION_STORAGE_KEY } from '../app/store/authSlice.ts'
import { refreshCsrfSession } from '../lib/api/client.ts'
import { ApiError } from '../lib/api/ApiError.ts'
import { api, type AuthUser } from '../lib/api/endpoints.ts'
import { renderWithProviders } from '../test/renderWithProviders.tsx'
import { useSessionGuard } from './useSessionGuard.ts'

vi.mock('../lib/api/endpoints.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api/endpoints.ts')>()),
  api: { auth: { logout: vi.fn(), me: vi.fn(), csrf: vi.fn() } },
}))

vi.mock('../lib/api/client.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api/client.ts')>()),
  refreshCsrfSession: vi.fn(),
  // No request has been made since the start of time: a ping is due whenever someone is active.
  lastRequestAt: () => 0,
}))

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const USER: AuthUser = {
  id: 'u1',
  email: 'a@b.co',
  full_name: 'A',
  phone: null,
  role: 'admin',
  is_active: true,
  last_login_at: null,
}

function Probe() {
  useSessionGuard()
  return null
}

/**
 * Mounts the guard and signs in; the session's date is `expiresInMs` from (fake) now and the
 * backend allows `idleMinutes` of inactivity.
 */
function setup(expiresInMs = 30 * DAY, idleMinutes = 30) {
  const { store } = renderWithProviders(<Probe />)
  act(() => {
    store.dispatch(
      googleSignIn.fulfilled(
        {
          expiresAt: new Date(Date.now() + expiresInMs).toISOString(),
          user: USER,
          idleTimeoutMinutes: idleMinutes,
        },
        'request-id',
        { credential: 'credential', nonce: 'test-nonce-0123456789' },
      ),
    )
  })
  return store
}

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
type Store = ReturnType<typeof setup>
const auth = (store: Store) => store.getState().auth

describe('useSessionGuard', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(api.auth.logout).mockResolvedValue(undefined)
    vi.mocked(api.auth.csrf).mockResolvedValue({ idleTimeoutMinutes: null })
    vi.mocked(refreshCsrfSession).mockResolvedValue({
      token: 'test-csrf',
      idleTimeoutMinutes: null,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
    window.localStorage.clear()
  })

  it('never signs anyone out for doing nothing while the token is valid, whatever idle limit the backend sent', async () => {
    const store = setup(30 * DAY, 30)

    await advance(3 * DAY)

    expect(auth(store).session).not.toBeNull()
    expect(auth(store).signedOutReason).toBeNull()
    expect(api.auth.logout).not.toHaveBeenCalled()
  })

  it('asks the backend nothing before the token expires', async () => {
    const store = setup(2 * DAY)

    await advance(2 * DAY - MINUTE)

    expect(api.auth.me).not.toHaveBeenCalled()
    expect(auth(store).session).not.toBeNull()
  })

  it('signs out and opens the login page once the token has expired (the backend answers 401)', async () => {
    vi.mocked(api.auth.me).mockRejectedValue(
      new ApiError('Your session has expired.', { status: 401 }),
    )
    const store = setup(2 * DAY)

    await advance(2 * DAY + 2_000)

    expect(api.auth.me).toHaveBeenCalledTimes(1)
    expect(auth(store).session).toBeNull()
    expect(auth(store).signedOutReason).toBe('expired')
  })

  it('keeps the session when the backend still accepts it, and waits for its new expiry', async () => {
    const later = () => new Date(Date.now() + 5 * DAY).toISOString()
    let next = ''
    vi.mocked(api.auth.me).mockImplementation(async () => {
      next = later()
      return { user: USER, expires_at: next } as Awaited<ReturnType<typeof api.auth.me>>
    })
    const store = setup(2 * DAY)

    await advance(2 * DAY + 2_000)

    expect(api.auth.me).toHaveBeenCalledTimes(1)
    expect(auth(store).session).not.toBeNull()
    expect(auth(store).session?.expiresAt).toBe(next)
    // Nothing more is asked until that new expiry.
    await advance(4 * DAY)
    expect(api.auth.me).toHaveBeenCalledTimes(1)
  })

  it('signs nobody out when the backend cannot be reached at expiry, and asks again later', async () => {
    vi.mocked(api.auth.me).mockRejectedValue(new ApiError('Network error', {}))
    const store = setup(2 * DAY)

    await advance(2 * DAY + 2_000)
    expect(auth(store).session).not.toBeNull()

    await advance(MINUTE)
    expect(api.auth.me).toHaveBeenCalledTimes(2)
    expect(auth(store).session).not.toBeNull()
  })

  it('does not ask again and again when the backend sends no expiry of its own', async () => {
    vi.mocked(api.auth.me).mockResolvedValue({ user: USER, expires_at: null } as Awaited<
      ReturnType<typeof api.auth.me>
    >)
    const store = setup(MINUTE)

    await advance(2 * DAY)

    expect(api.auth.me).toHaveBeenCalledTimes(1)
    expect(auth(store).session).not.toBeNull()
  })

  it('tells the server someone is here while they work, so its own timer keeps the session', async () => {
    setup()

    await advance(5 * MINUTE)
    fireEvent.pointerMove(document.body)
    await advance(MINUTE)

    expect(refreshCsrfSession).toHaveBeenCalled()
  })

  it('does not ping the server for someone who has done nothing', async () => {
    setup()
    // Signing in counts as being there; after 10 quiet minutes nothing is sent any more.
    await advance(11 * MINUTE)
    vi.mocked(refreshCsrfSession).mockClear()

    await advance(2 * DAY)

    expect(refreshCsrfSession).not.toHaveBeenCalled()
  })

  it('signs out here when the session is removed in another tab (a sign-out there)', () => {
    const store = setup()

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: SESSION_STORAGE_KEY, newValue: null }),
      )
    })

    expect(auth(store).session).toBeNull()
    expect(auth(store).signedOutReason).toBeNull() // a deliberate sign-out, not a timeout
  })

  it('ignores storage changes that are not the session being removed', () => {
    const store = setup()

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'polymer-crm:theme', newValue: null }),
      )
      window.dispatchEvent(
        new StorageEvent('storage', { key: SESSION_STORAGE_KEY, newValue: '{}' }),
      )
    })

    expect(auth(store).session).not.toBeNull()
  })

  it('does nothing while signed out', async () => {
    const { store } = renderWithProviders(<Probe />)

    await advance(2 * DAY)

    expect(auth(store).session).toBeNull()
    expect(refreshCsrfSession).not.toHaveBeenCalled()
    expect(api.auth.logout).not.toHaveBeenCalled()
  })
})
