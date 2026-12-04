/**
 * Where to go after signing in: the page the person was headed to (`ProtectedRoute` keeps its
 * path in the router state), but only when it is a path inside this app. Anything else — an
 * absolute address, a protocol-relative `//host`, a backslash trick (`/\host`, which browsers
 * read as `//host`) or control characters — goes to the dashboard instead, so the login page can
 * never be used to send someone to another site.
 */
export function safeReturnPath(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string') return fallback
  if (!value.startsWith('/') || value.startsWith('//')) return fallback
  // eslint-disable-next-line no-control-regex -- control characters are exactly what is refused
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return fallback
  return value
}
