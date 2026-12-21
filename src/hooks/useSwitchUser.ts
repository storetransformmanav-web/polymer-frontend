import { useCallback, useState } from 'react'
import { switchBack, switchUser } from '../app/store/authSlice.ts'
import { useAppDispatch, useAppSelector } from '../app/store/hooks.ts'

const FAILED = 'Something went wrong. Please try again.'

/**
 * The page the admin switched from (the users list, or a user's page), kept for this tab so that
 * switching back returns there. Only a users address is ever followed.
 */
const FROM_KEY = 'polymer-crm:switched-from'
const isUsersPath = (path: string) => /^\/users(\/[\w%.-]+)?$/.test(path)

function rememberPage(path: string) {
  try {
    if (isUsersPath(path)) sessionStorage.setItem(FROM_KEY, path)
    else sessionStorage.removeItem(FROM_KEY)
  } catch {
    // No storage: switching back goes to the viewed user's page.
  }
}

function rememberedPage(): string | null {
  try {
    const path = sessionStorage.getItem(FROM_KEY)
    return path && isUsersPath(path) ? path : null
  } catch {
    return null
  }
}

/** The switch back on its way: the top bar and the sidebar share it, so only one is sent. */
let leaving: Promise<string | null> | null = null

/**
 * An admin "logging in as" another user. Both directions reload the whole app once the backend
 * has answered, so the menus, permissions and every list are the new user's: after switching to
 * the dashboard, after switching back to the page the admin switched from.
 */
export function useSwitchUser() {
  const dispatch = useAppDispatch()
  const session = useAppSelector((state) => state.auth.session)
  const [isSwitching, setIsSwitching] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(async (request: () => Promise<string | null>, path: string) => {
    setIsSwitching(true)
    setError(null)
    const failure = await request()
    if (failure === null) {
      window.location.assign(path)
      return
    }
    setIsSwitching(false)
    setError(failure)
  }, [])

  return {
    /** The signed-in user is an admin in their own session (not already switched). */
    mayOfferSwitch:
      session?.user.role.trim().toLowerCase() === 'admin' && !session.switchedBy,
    /** Who is being viewed and which admin is behind it; null in an ordinary session. */
    switched: session?.switchedBy ? { user: session.user, by: session.switchedBy } : null,
    isSwitching,
    error,
    clearError: () => setError(null),
    switchTo: (userId: string, reason: string) => {
      const from = window.location.pathname
      return run(async () => {
        const result = await dispatch(switchUser({ userId, reason }))
        if (!switchUser.fulfilled.match(result)) return result.payload ?? FAILED
        rememberPage(from)
        return null
      }, '/')
    },
    switchBack: () => {
      const viewed = session?.user.id
      return run(
        () => {
          leaving ??= dispatch(switchBack())
            .then((result) =>
              switchBack.fulfilled.match(result) ? null : (result.payload ?? FAILED),
            )
            .finally(() => {
              leaving = null
            })
          return leaving
        },
        rememberedPage() ?? (viewed ? `/users/${encodeURIComponent(viewed)}` : '/'),
      )
    },
  }
}
