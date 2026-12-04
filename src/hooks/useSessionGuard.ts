import { useCallback, useEffect, useState } from 'react'
import {
  idleTimeoutUpdated,
  logout,
  sessionCleared,
  SESSION_ACTIVITY_KEY,
  SESSION_STORAGE_KEY,
} from '../app/store/authSlice.ts'
import { useAppDispatch, useAppSelector } from '../app/store/hooks.ts'
import { lastRequestAt, refreshCsrfSession } from '../lib/api/client.ts'
import { idleTimeoutMs } from '../lib/idleTimeout.ts'

const CHECK_INTERVAL_MS = 30_000
/**
 * The idle limit is **the backend's** (`idle_timeout_minutes`: 1440 — 24 hours — now, kept in the
 * session as `Session.idleTimeoutMinutes`): the person is signed out after that long with nothing
 * done, in any tab. There is no number of minutes in this file.
 */
/**
 * The server counts a session's idle time in *requests* (it cannot see the mouse), while this guard
 * counts mouse and keyboard activity. So when the person is here but the page has made no call for
 * this long, one cheap call (`GET /auth/csrf`) tells the server so — the two timers then agree.
 * (Shorter when the idle limit itself is short, so a ping always lands well before it.)
 */
export const KEEPALIVE_AFTER_MS = 10 * 60_000
/** How often activity is written down for the other tabs (it can come many times a second). */
const RECORD_EVERY_MS = 15_000
/** How long before an idle sign-out, and before the session's end, the person is warned. */
export const IDLE_WARNING_MS = 2 * 60_000
export const EXPIRY_WARNING_MS = 5 * 60_000
/** What counts as the person being there. Background requests and polling do not. */
const ACTIVITY_EVENTS = [
  'pointerdown',
  'pointermove',
  'keydown',
  'wheel',
  'scroll',
] as const

function readLastActivity(): number | null {
  try {
    const stored = Number(window.localStorage.getItem(SESSION_ACTIVITY_KEY))
    return Number.isFinite(stored) && stored > 0 ? stored : null
  } catch {
    return null
  }
}

function writeLastActivity(time: number) {
  try {
    window.localStorage.setItem(SESSION_ACTIVITY_KEY, String(time))
  } catch {
    // localStorage unavailable — this tab's own clock still counts.
  }
}

export interface SessionWarning {
  /** `idle`: doing anything keeps the session. `expiry`: the session ends whatever happens. */
  kind: 'idle' | 'expiry'
  endsAt: number
}

/** Tells the server someone is here, and follows its idle limit if that changed. */
function pingServer(onLimit: (minutes: number) => void) {
  void refreshCsrfSession()
    .then(({ idleTimeoutMinutes }) => {
      if (idleTimeoutMinutes !== null) onLimit(idleTimeoutMinutes)
    })
    .catch(() => undefined)
}

/**
 * Keeps a signed-in session honest while the app is open:
 *  - signs out when the session passes its `expiresAt` (30 days after signing in with "Remember me", else 1 day),
 *    instead of waiting for the next request to fail — and revokes the token;
 *  - when the session is removed in another tab (logout there), signs out
 *    here too, so one logout really ends the session everywhere.
 *  - signs out after the backend's idle limit (24 hours now) with no activity in any tab, with or
 *    without "Remember me", and revokes the token. The time is kept in localStorage, so it also
 *    catches a browser that was closed and reopened later, and activity in one tab keeps every
 *    other tab signed in.
 *  - while the person is active but the page makes no calls, pings the server every 10 minutes
 *    (`KEEPALIVE_AFTER_MS`) so its idle timer, which counts only requests, agrees with this one.
 *    The ping's answer also carries the limit, so a change on the server is followed.
 * Nothing here signs anyone out because of a server answer: that is only ever a 401 (the API
 * client's response handler).
 * The checks also run the moment a hidden/sleeping tab becomes visible, since browsers throttle
 * timers in background tabs. This is a browser-side limit: the backend should enforce its own.
 *
 * It also returns a `warning` shortly before either sign-out.
 */
export function useSessionGuard() {
  const dispatch = useAppDispatch()
  const session = useAppSelector((state) => state.auth.session)
  const [warning, setWarning] = useState<SessionWarning | null>(null)
  // The session whose "ending soon" notice has been read.
  const [dismissed, setDismissed] = useState<string | null>(null)

  const keepAlive = useCallback(() => {
    pingServer((minutes) => dispatch(idleTimeoutUpdated(minutes)))
  }, [dispatch])

  useEffect(() => {
    if (!session) return undefined

    const expiresAt = Date.parse(session.expiresAt)
    const idleLimitMs = idleTimeoutMs(session.idleTimeoutMinutes)
    const keepAliveAfterMs = Math.min(KEEPALIVE_AFTER_MS, Math.floor(idleLimitMs / 3))
    let lastActivity = readLastActivity()
    if (lastActivity === null) {
      lastActivity = Date.now()
      writeLastActivity(lastActivity)
    }
    let lastWritten = lastActivity
    let idleWarned = false

    function show(next: SessionWarning | null) {
      idleWarned = next?.kind === 'idle'
      setWarning((now) =>
        now?.kind === next?.kind && now?.endsAt === next?.endsAt ? now : next,
      )
    }

    function recordActivity() {
      const now = Date.now()
      const latest = Math.max(lastActivity ?? 0, readLastActivity() ?? 0)
      // Back after longer than a limit (a laptop waking): the limit applies before this counts.
      if (now - latest >= idleLimitMs) {
        check()
        return
      }
      lastActivity = now
      // Doing anything answers "are you still there?".
      if (idleWarned) {
        show(null)
        writeLastActivity(now)
        lastWritten = now
        keepAlive()
      }
      if (lastActivity - lastWritten >= RECORD_EVERY_MS) {
        lastWritten = lastActivity
        writeLastActivity(lastActivity)
      }
    }

    function check() {
      const now = Date.now()
      if (Number.isFinite(expiresAt) && now >= expiresAt) {
        dispatch(logout('expired'))
        return
      }
      // The latest of this tab's activity and what the other tabs wrote down.
      const latest = Math.max(lastActivity ?? 0, readLastActivity() ?? 0)
      if (now - latest >= idleLimitMs) {
        dispatch(logout('idle'))
        return
      }
      const idleEnds = latest + idleLimitMs
      if (Number.isFinite(expiresAt) && expiresAt - now <= EXPIRY_WARNING_MS) {
        show({ kind: 'expiry', endsAt: expiresAt })
      } else if (idleEnds - now <= Math.min(IDLE_WARNING_MS, idleLimitMs / 4)) {
        show({ kind: 'idle', endsAt: idleEnds })
      } else show(null)
      // Someone is active but nothing has been asked of the server for a while: let it know. (The
      // request itself resets `lastRequestAt`, so this goes out about every 10 minutes at most; a
      // 401 here ends the session like any other, and a network failure is ignored.) The answer
      // says how long the session may sit idle, so a change of the server's limit is followed.
      if (now - latest < keepAliveAfterMs && now - lastRequestAt() >= keepAliveAfterMs) {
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
    // A browser reopened after the limit is signed out straight away.
    check()

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('storage', handleStorage)
      for (const name of ACTIVITY_EVENTS) {
        window.removeEventListener(name, recordActivity, { capture: true })
      }
      window.clearInterval(timer)
    }
  }, [dispatch, session, keepAlive])

  const staySignedIn = useCallback(() => {
    // The person is here, for every tab.
    writeLastActivity(Date.now())
    setWarning(null)
    keepAlive()
  }, [keepAlive])

  const expiresKey = session?.expiresAt ?? null
  const shown =
    !session || (warning?.kind === 'expiry' && dismissed === expiresKey) ? null : warning

  return {
    warning: shown,
    staySignedIn,
    dismissWarning: () => setDismissed(expiresKey),
  }
}
