import { useCallback, useEffect, useRef } from 'react'
import {
  idleTimeoutUpdated,
  restoreSession,
  sessionCleared,
  SESSION_STORAGE_KEY,
  sinceSessionCheck,
} from '../app/store/authSlice.ts'
import { useAppDispatch, useAppSelector } from '../app/store/hooks.ts'
import { lastRequestAt, refreshCsrfSession } from '../lib/api/client.ts'

const CHECK_INTERVAL_MS = 30_000
/**
 * The server counts a session's idle time in *requests* (it cannot see the mouse). So when the
 * person is here but the page has made no call for this long, one cheap call (`GET /auth/csrf`)
 * tells the server so, and the server does not end a session that is in use.
 */
export const KEEPALIVE_AFTER_MS = 10 * 60_000
/** What counts as the person being there. Background requests and polling do not. */
const ACTIVITY_EVENTS = [
  'pointerdown',
  'pointermove',
  'keydown',
  'wheel',
  'scroll',
] as const

/** The longest a browser timer can wait (about 24.8 days); a later expiry is waited for in steps. */
const MAX_TIMER_MS = 2 ** 31 - 1
/** A moment after the token's expiry, so the server has really ended it when it is asked. */
const EXPIRY_MARGIN_MS = 1_000
/** When the server could not be reached at expiry, it is asked again after this long. */
const RETRY_CHECK_MS = 60_000
/** A session the backend confirmed this recently (the page load) is not asked about again. */
const RECENTLY_CHECKED_MS = 30_000

/** Tells the server someone is here, and keeps the limit it answers with. */
function pingServer(onLimit: (minutes: number) => void) {
  void refreshCsrfSession()
    .then(({ idleTimeoutMinutes }) => {
      if (idleTimeoutMinutes !== null) onLimit(idleTimeoutMinutes)
    })
    .catch(() => undefined)
}

/**
 * Keeps a signed-in session going while the app is open, and ends it when the backend's token
 * has really expired. There is **no idle sign-out** and **no number of days in the app**: the only
 * date used is the token's own expiry, as the backend sent it (`session.expiresAt`).
 *  - At that moment (or when the tab is shown again after it, e.g. after the computer slept) the
 *    backend is asked (`GET /auth/me`, through `restoreSession`): a 401 means the session is over,
 *    so the person is signed out and sent to the login page ("Your session has expired"); a 200
 *    means it is still valid (the token was extended), and its new expiry is waited for instead.
 *    Nobody is signed out while the backend still accepts the session.
 *  - when the session is removed in another tab (a sign-out there), this tab signs out too, so one
 *    sign-out really ends the session everywhere; another tab switching user reloads this one;
 *  - while the person is active but the page makes no calls, the server is pinged every 10 minutes
 *    (`KEEPALIVE_AFTER_MS`), so its own idle timer, which counts only requests, keeps the session.
 * Only the server can still end a session: a 401 on any request (the API client's handler) opens
 * the login page with the server's message.
 */
export function useSessionGuard() {
  const dispatch = useAppDispatch()
  const session = useAppSelector((state) => state.auth.session)

  const expiresAt = session?.expiresAt ?? null
  // The expiry already checked with the backend and found still valid with no later date: it is
  // not asked about again (no loop when the backend sends no expiry of its own).
  const checkedExpiry = useRef<string | null>(null)

  // The token's expiry: ask the backend then, and sign out only if it says the session is over.
  useEffect(() => {
    if (!expiresAt) return undefined
    const expiry = Date.parse(expiresAt)
    if (!Number.isFinite(expiry) || checkedExpiry.current === expiresAt) return undefined

    let timer = 0
    let checking = false

    async function verify() {
      if (checking) return
      checking = true
      const result = await dispatch(restoreSession())
      checking = false
      // 401: the slice has already ended the session — the login page opens.
      if (restoreSession.rejected.match(result)) {
        if (result.payload === 'unreachable') {
          // No answer (offline, a server error): nobody is signed out on a guess; ask again later.
          timer = window.setTimeout(() => void verify(), RETRY_CHECK_MS)
        }
        return
      }
      // Still signed in: a new expiry re-runs this effect; the same one is not asked about again.
      if (result.payload.expiresAt === expiresAt) checkedExpiry.current = expiresAt
    }

    function arm() {
      const wait = expiry + EXPIRY_MARGIN_MS - Date.now()
      if (wait <= 0 && sinceSessionCheck() < RECENTLY_CHECKED_MS) {
        // The page load has just asked the backend and it still accepts this session: asking
        // again now would only repeat `GET /auth/me` and `GET /auth/csrf`.
        checkedExpiry.current = expiresAt
      } else if (wait <= 0) void verify()
      else
        timer = window.setTimeout(
          wait > MAX_TIMER_MS ? arm : () => void verify(),
          Math.min(wait, MAX_TIMER_MS),
        )
    }

    // A sleeping computer delays timers: when the tab is shown again past the expiry, check now.
    function handleVisibility() {
      if (
        document.visibilityState === 'visible' &&
        Date.now() >= expiry + EXPIRY_MARGIN_MS
      ) {
        window.clearTimeout(timer)
        void verify()
      }
    }

    arm()
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [dispatch, expiresAt])

  const keepAlive = useCallback(() => {
    pingServer((minutes) => dispatch(idleTimeoutUpdated(minutes)))
  }, [dispatch])

  useEffect(() => {
    if (!session) return undefined

    let lastActivity = Date.now()

    function recordActivity() {
      lastActivity = Date.now()
    }

    function check() {
      const now = Date.now()
      // Someone is active but nothing has been asked of the server for a while: let it know. (The
      // request itself resets `lastRequestAt`, so this goes out about every 10 minutes at most; a
      // network failure is ignored.)
      if (
        now - lastActivity < KEEPALIVE_AFTER_MS &&
        now - lastRequestAt() >= KEEPALIVE_AFTER_MS
      ) {
        keepAlive()
      }
    }

    function handleStorage(event: StorageEvent) {
      // `key === null` means localStorage was cleared wholesale.
      const sessionRemoved =
        (event.key === SESSION_STORAGE_KEY || event.key === null) &&
        event.newValue === null
      if (sessionRemoved) dispatch(sessionCleared())
      // Another tab switched user (or switched back): the cookie is theirs now, so start again.
      else if (event.key === SESSION_STORAGE_KEY && isOtherUser(event.newValue)) {
        window.location.reload()
      }
    }

    function isOtherUser(stored: string | null) {
      try {
        const id = JSON.parse(stored ?? '')?.user?.id
        return typeof id === 'string' && id !== session?.user.id
      } catch {
        return false
      }
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible') check()
    }

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('storage', handleStorage)
    // `capture`: a component that stops an event, or scrolls its own box, still counts.
    for (const name of ACTIVITY_EVENTS) {
      window.addEventListener(name, recordActivity, { capture: true, passive: true })
    }
    const timer = window.setInterval(check, CHECK_INTERVAL_MS)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('storage', handleStorage)
      for (const name of ACTIVITY_EVENTS) {
        window.removeEventListener(name, recordActivity, { capture: true })
      }
      window.clearInterval(timer)
    }
  }, [dispatch, session, keepAlive])
}
