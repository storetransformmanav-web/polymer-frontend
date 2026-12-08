/**
 * The backend's idle limit for a session (`idle_timeout_minutes`, sent with the sign-in answers and
 * with `GET /auth/csrf`). The app only keeps it as information: it never signs anyone out on it, and
 * it has no number of its own for it — when the backend sends none, there is none.
 */

/** The longest limit that is believed (a year): a nonsense value is ignored. */
const MAX_IDLE_TIMEOUT_MINUTES = 365 * 24 * 60

/** `idle_timeout_minutes` from an answer: a positive number of minutes, else null (not sent / unusable). */
export function readIdleTimeoutMinutes(value: unknown): number | null {
  const minutes = typeof value === 'string' ? Number(value) : value
  return typeof minutes === 'number' &&
    Number.isFinite(minutes) &&
    minutes > 0 &&
    minutes <= MAX_IDLE_TIMEOUT_MINUTES
    ? minutes
    : null
}
