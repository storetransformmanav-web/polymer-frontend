/**
 * Security-relevant signals from the browser. An event holds **no free text**: no error message, no
 * request body or query, no name, no record id — only a kind, the screen with its ids blanked, an
 * HTTP status and an error's class name. That is how tokens, cookies, PINs and employee details are
 * kept out: they are never collected, not filtered out afterwards.
 *
 * This is a hint for investigation, not an audit log. The browser is under its user's control, so
 * the record that counts is the backend's (the activity log).
 */

export type SecurityEventType =
  | 'render_error'
  | 'script_error'
  | 'unauthorised'
  | 'forbidden'
  | 'blocked_page'
  | 'rapid_navigation'
  | 'repeated_validation_failures'
  | 'credential_in_url'

export interface SecurityEvent {
  type: SecurityEventType
  at: string
  /** The screen, e.g. `/users/:id`. */
  screen: string
  /** The API call it was about, e.g. `/hr/employees/:id`. */
  api?: string
  method?: string
  status?: number
  /** An error's class name (`TypeError`), never its message. */
  errorName?: string
}

/** Path words that are safe to keep; anything else in an address is someone's record. */
const WORDS = new Set(
  (
    'access account-refs actions activity adjust adjustments analytics approve attendance auth ' +
    'cancel collections confirm csrf customers details email-templates employees export google ' +
    'history holidays hr hrms import inventory invoices leave leave-types locks login logout me ' +
    'media metafields monthly new orders otp pay payroll my-pay me payslips pin preview products profile ' +
    'punches reasons refunds reject reminders reopen request requests returns reviews roles sage ' +
    'salary-changes sales security settings shops stock summary switch switch-back sync tags ' +
    'time-requests users verify year client-events calculate channels check contact-history ' +
    'customer delete-check general logout-all metafield-definitions metaobjects order ' +
    'overview pdf permissions process push refresh reorder reset returnable rule-options ' +
    'rules setup status test transactions upload upload-target api'
  ).split(' '),
)

export function blankIds(path: string): string {
  const clean = path.split(/[?#]/)[0]
  return clean
    .split('/')
    .map((part) => (part === '' || WORDS.has(part) ? part : ':id'))
    .join('/')
}

const KEEP = 50
/** The same event again within this long is not recorded again. */
const REPEAT_MS = 60_000
const NAVIGATIONS = { count: 30, within: 10_000 }
const REJECTIONS = { count: 5, within: 60_000 }

const events: SecurityEvent[] = []
const seen = new Map<string, number>()
let sender: ((event: SecurityEvent) => void) | null = null

export function setSecuritySender(send: ((event: SecurityEvent) => void) | null) {
  sender = send
}

export function getSecurityEvents(): readonly SecurityEvent[] {
  return events
}

type Details = Partial<Pick<SecurityEvent, 'api' | 'method' | 'status' | 'errorName'>>

/** Never throws: monitoring must not break the thing it watches. */
export function recordSecurityEvent(type: SecurityEventType, details: Details = {}) {
  try {
    const event: SecurityEvent = {
      type,
      at: new Date().toISOString(),
      screen: blankIds(window.location.pathname),
      ...(details.api ? { api: blankIds(details.api) } : {}),
      ...(details.method ? { method: details.method.toUpperCase() } : {}),
      ...(details.status ? { status: details.status } : {}),
      ...(details.errorName
        ? { errorName: details.errorName.replace(/[^A-Za-z]/g, '').slice(0, 40) }
        : {}),
    }
    const key = [type, event.screen, event.api, event.status, event.errorName].join('|')
    const now = Date.now()
    if (now - (seen.get(key) ?? -REPEAT_MS) < REPEAT_MS) return
    seen.set(key, now)
    events.push(event)
    if (events.length > KEEP) events.shift()
    sender?.(event)
  } catch {
    // Nothing to do: there is nowhere safe to report a fault in the reporter.
  }
}

/** True once `limit.count` calls have landed within `limit.within`; then counts afresh. */
function burst(times: number[], limit: { count: number; within: number }): boolean {
  const now = Date.now()
  times.push(now)
  while (times.length && now - times[0] > limit.within) times.shift()
  if (times.length < limit.count) return false
  times.length = 0
  return true
}

const navigations: number[] = []
let lastPath = ''

export function noteNavigation(path: string) {
  if (path === lastPath) return
  lastPath = path
  if (burst(navigations, NAVIGATIONS)) recordSecurityEvent('rapid_navigation')
}

const rejections: number[] = []

/** A request the backend rejected as invalid (400 / 422). */
export function noteRejectedInput(details: Details) {
  if (burst(rejections, REJECTIONS))
    recordSecurityEvent('repeated_validation_failures', details)
}

/** Script errors and unhandled promise rejections outside React's error boundaries. */
export function watchScriptErrors() {
  const name = (error: unknown) => (error instanceof Error ? error.name : 'Unknown')
  const onError = (event: ErrorEvent) =>
    recordSecurityEvent('script_error', { errorName: name(event.error) })
  const onRejection = (event: PromiseRejectionEvent) => {
    // A failed API call is already recorded where it happens, if it matters.
    if (name(event.reason) !== 'ApiError')
      recordSecurityEvent('script_error', { errorName: name(event.reason) })
  }
  window.addEventListener('error', onError)
  window.addEventListener('unhandledrejection', onRejection)
  return () => {
    window.removeEventListener('error', onError)
    window.removeEventListener('unhandledrejection', onRejection)
  }
}
