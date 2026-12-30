import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const SESSION_KEY = 'polymer-crm:session'
const FUTURE = new Date(Date.now() + 60 * 60 * 1000).toISOString()
const PAST = new Date(Date.now() - 60 * 60 * 1000).toISOString()

const validSession = {
  expiresAt: FUTURE,
  user: { id: 'u1', email: 'a@b.co', role: 'admin' },
}

/** The slice reads localStorage once at import time, so load a fresh copy per case. */
async function loadSessionFromStorage(stored: string | null) {
  vi.resetModules()
  if (stored === null) window.localStorage.removeItem(SESSION_KEY)
  else window.localStorage.setItem(SESSION_KEY, stored)

  const { authReducer } = await import('./authSlice.ts')
  return authReducer(undefined, { type: 'test/init' }).session
}

describe('restoring a saved session', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => window.localStorage.clear())

  it('restores a well-formed, unexpired session', async () => {
    expect(await loadSessionFromStorage(JSON.stringify(validSession))).toMatchObject({
      user: { id: 'u1' },
    })
  })

  it('keeps real permissions and fills missing display fields instead of signing out', async () => {
    const restored = await loadSessionFromStorage(
      JSON.stringify({
        ...validSession,
        user: {
          ...validSession.user,
          permissions: { users: { view: true, manage: false } },
        },
      }),
    )

    expect(restored?.user).toEqual({
      ...validSession.user,
      full_name: null,
      phone: null,
      last_login_at: null,
      is_active: true,
      permissions: { users: { view: true, manage: false } },
    })
  })

  it('never keeps a token: a session saved by an older version is rewritten without it', async () => {
    const restored = await loadSessionFromStorage(
      JSON.stringify({ ...validSession, accessToken: 'old-token', refreshToken: 'r' }),
    )

    expect(restored).toMatchObject({ expiresAt: FUTURE, user: validSession.user })
    expect(restored).not.toHaveProperty('accessToken')
    const stored = JSON.parse(window.localStorage.getItem(SESSION_KEY) ?? '{}')
    expect(stored).not.toHaveProperty('accessToken')
    expect(stored).not.toHaveProperty('refreshToken')
  })

  it('has no session when nothing is stored', async () => {
    expect(await loadSessionFromStorage(null)).toBeNull()
  })

  it('keeps a session whose date has passed: only a sign-out ends it', async () => {
    const restored = await loadSessionFromStorage(
      JSON.stringify({ ...validSession, expiresAt: PAST }),
    )
    expect(restored?.user.id).toBe(validSession.user.id)
  })

  it.each([
    ['not JSON', '{oops'],
    ['a JSON string', JSON.stringify('token')],
    ['null', 'null'],
    ['an array', '[]'],
    ['no expiry', JSON.stringify({ ...validSession, expiresAt: undefined })],
    ['an unparseable expiry', JSON.stringify({ ...validSession, expiresAt: 'someday' })],
    ['no user', JSON.stringify({ ...validSession, user: undefined })],
    [
      'a user without an id',
      JSON.stringify({ ...validSession, user: { role: 'admin' } }),
    ],
    [
      'a user without a role',
      JSON.stringify({ ...validSession, user: { id: 'u1', email: 'a@b.co' } }),
    ],
    [
      'a role that is not text',
      JSON.stringify({
        ...validSession,
        user: { ...validSession.user, role: { admin: true } },
      }),
    ],
    [
      'a permission edited to something other than true / false',
      JSON.stringify({
        ...validSession,
        user: {
          ...validSession.user,
          permissions: { users: { view: 'yes', manage: 1 } },
        },
      }),
    ],
    [
      'permissions that are not an object of areas',
      JSON.stringify({
        ...validSession,
        user: { ...validSession.user, permissions: 'all' },
      }),
    ],
  ])('refuses tampered or corrupted storage: %s', async (_label, stored) => {
    // The UI trusts this object, so a hand-edited value must never be accepted.
    expect(await loadSessionFromStorage(stored)).toBeNull()
  })
})

describe('the session date', () => {
  const NOW = Date.parse('2026-10-20T10:00:00Z')
  const DAY = 24 * 60 * 60 * 1000

  async function sessionExpiry(expiresAt: string) {
    vi.resetModules()
    const slice = await import('./authSlice.ts')
    return slice.sessionExpiry(expiresAt, NOW)
  }

  it('is the backend token’s own date: the app adds no number of days', async () => {
    const SHORT = new Date(NOW + 2 * 60 * 60 * 1000).toISOString()
    const LONG = new Date(NOW + 90 * DAY).toISOString()

    expect(await sessionExpiry(SHORT)).toBe(SHORT)
    expect(await sessionExpiry(LONG)).toBe(LONG)
  })

  it('is the time of signing in when the backend date is unreadable', async () => {
    expect(await sessionExpiry('soon')).toBe(new Date(NOW).toISOString())
  })
})

describe('sessionNameChanged', () => {
  it('puts a saved profile name into the signed-in user', async () => {
    const { authReducer, sessionNameChanged } = await import('./authSlice.ts')
    const base = authReducer(undefined, { type: 'init' })
    const state = {
      ...base,
      session: {
        expiresAt: '2099-01-01T00:00:00Z',
        user: { id: 'u1', email: 'a@example.com', full_name: 'Old Name', role: 'admin' },
      },
    } as unknown as typeof base
    const next = authReducer(state, sessionNameChanged({ full_name: ' New Name ' }))
    expect(next.session?.user.full_name).toBe('New Name')
    expect(
      authReducer(state, sessionNameChanged({ full_name: '  ' })).session?.user.full_name,
    ).toBe('Old Name')
  })
})
