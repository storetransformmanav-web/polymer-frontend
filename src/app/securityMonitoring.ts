import { env } from '../config/env.ts'
import { apiClient } from '../lib/api/client.ts'
import {
  blankIds,
  getSecurityEvents,
  setSecuritySender,
  watchScriptErrors,
} from '../lib/securityMonitor.ts'

/** The most one page load ever sends, so a fault that repeats can't flood the server. */
const MAX_SENT = 50
let sent = 0

/**
 * Starts the browser's security monitoring. Events are sent only when the backend has somewhere to
 * receive them (`VITE_SECURITY_EVENTS_PATH`); until then they stay in memory. In development they
 * can be read in the console with `securityEvents()`.
 */
export function startSecurityMonitoring() {
  const path = env.securityEventsPath
  if (path) {
    setSecuritySender((event) => {
      // A failed report must not report itself.
      if (event.api === blankIds(path) || sent >= MAX_SENT) return
      sent += 1
      void apiClient.post(path, event).catch(() => {})
    })
  }
  if (env.isDev) {
    Object.assign(window, { securityEvents: () => [...getSecurityEvents()] })
  }
  const stop = watchScriptErrors()
  return () => {
    stop()
    setSecuritySender(null)
  }
}
