import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from './authSlice.ts'

const SESSION = {
  expiresAt: '2099-01-01T00:00:00Z',
  user: {
    id: 'u1',
    role: 'admin',
    email: 'admin@example.com',
    full_name: 'Test Admin',
    phone: '07000000000',
    is_active: true,
    last_login_at: '2026-01-01T00:00:00Z',
  },
}

/** A fresh module graph: the auth slice reads the stored session when it first loads. */
async function loadApp() {
  window.localStorage.setItem('polymer-crm:session', JSON.stringify(SESSION))
  vi.resetModules()
  const [{ createAppStore }, auth, shop] = await Promise.all([
    import('./store.ts'),
    import('./authSlice.ts'),
    import('./shopSlice.ts'),
  ])
  return { store: createAppStore(), auth, shop }
}

type App = Awaited<ReturnType<typeof loadApp>>

/** Leaves something of this person's in the slices that hold data. */
function useAStore({ store, shop }: App) {
  store.dispatch(shop.shopSelected('first-person-store'))
}

function expectNothingLeft({ store }: App) {
  const state = store.getState()
  expect(state.shop.selected).not.toBe('first-person-store')
  for (const slice of [state.products, state.customers, state.orders, state.inventory]) {
    expect(slice.filters.shop).not.toBe('first-person-store')
  }
}

describe('nothing of one person is left for the next', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => {
    window.localStorage.clear()
    vi.resetModules()
  })

  const endings: [string, (app: App) => { type: string }][] = [
    ['signing out', ({ auth }) => auth.sessionCleared(undefined)],
    ['a 401 from the server', ({ auth }) => auth.sessionEnded('Please sign in again.')],
    [
      'a failed session check at page load',
      ({ auth }) => ({
        type: auth.restoreSession.rejected.type,
        payload: 'unauthorized',
        error: {},
        meta: {},
      }),
    ],
    [
      'becoming another user',
      ({ auth }) =>
        auth.sessionSwitched({
          ...(SESSION as unknown as Session),
          user: { ...(SESSION as unknown as Session).user, id: 'u2' },
        }),
    ],
  ]

  it.each(endings)('empties the cached data on %s', async (_name, ending) => {
    const app = await loadApp()
    useAStore(app)
    expect(app.store.getState().orders.filters.shop).toBe('first-person-store')

    app.store.dispatch(ending(app))

    expectNothingLeft(app)
  })

  it('keeps the data while the same person stays signed in', async () => {
    const app = await loadApp()
    useAStore(app)

    app.store.dispatch(app.auth.idleTimeoutUpdated(30))

    expect(app.store.getState().orders.filters.shop).toBe('first-person-store')
  })

  it('writes no email, phone number or sign-in history to the browser', async () => {
    const app = await loadApp()

    app.store.dispatch(app.auth.idleTimeoutUpdated(30))

    const stored = window.localStorage.getItem('polymer-crm:session') ?? ''
    expect(stored).not.toContain('admin@example.com')
    expect(stored).not.toContain('07000000000')
    expect(stored).not.toContain('2026-01-01')
    expect(stored).not.toMatch(/token|password|otp/i)
  })
})
