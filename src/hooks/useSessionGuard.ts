import { useCallback, useEffect } from 'react'
import {
  idleTimeoutUpdated,
  sessionCleared,
  SESSION_STORAGE_KEY,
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

/** Tells the server someone is here, and keeps the limit it answers with. */
function pingServer(onLimit: (minutes: number) => void) {
  void refreshCsrfSession()
    .then(({ idleTimeoutMinutes }) => {
      if (idleTimeoutMinutes !== null) onLimit(idleTimeoutMinutes)
    })
    .catch(() => undefined)
}

/**
 * Keeps a signed-in session going while the app is open. **The app never signs anyone out on a
 * timer**: there is no idle sign-out and no sign-out when a session date passes (removed by choice) —
 * a person leaves only by signing out. What remains:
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
