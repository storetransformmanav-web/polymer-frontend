/** Only http(s) links are ever rendered as hrefs or image sources (never `javascript:` etc). */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    // `https://shop.example@evil.example` reads like one site and opens another.
    if (parsed.username || parsed.password) return null
    return parsed.href
  } catch {
    return null
  }
}

/**
 * A `mailto:` link, only for something that is one plain address. Anything that could add a
 * subject, a body or more recipients (`?`, `&`, `%`, commas…) gets no link.
 */
export function safeMailto(email: string | null | undefined): string | null {
  const address = (email ?? '').trim()
  return /^[^\s@<>?&%#,;:"]+@[^\s@<>?&%#,;:"/]+$/.test(address)
    ? `mailto:${address}`
    : null
}
