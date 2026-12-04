/** One plain address: no spaces, no angle brackets, and nothing that adds fields to the draft. */
const PLAIN_ADDRESS = /^[^\s@<>?&#%]+@[^\s@<>?&#%]+$/

/**
 * A `mailto:` link for a value that is one plain email address, else null (show it as text).
 * A value from the API is never put in a link unchecked: `?`, `&` and the like would add a
 * subject, body or extra recipients to the email the link opens.
 */
export function mailHref(email: string | null | undefined): string | null {
  const address = (email ?? '').trim()
  return PLAIN_ADDRESS.test(address) ? `mailto:${address}` : null
}
