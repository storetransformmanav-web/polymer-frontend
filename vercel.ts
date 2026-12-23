/// <reference types="node" />
/**
 * Vercel's settings for the live site, in place of `vercel.json` (which cannot read variables).
 * The backend's address comes from `API_PROXY_TARGET`: set it in Vercel → Settings →
 * Environment Variables, and redeploy after changing it.
 *
 * Every header value is built as a plain string first, and checked, before it goes into
 * `config`: Vercel refuses the whole file ("missing required property `value`") when a value
 * is not a ready string.
 */
const apiUrl = String(process.env.API_PROXY_TARGET ?? '')
  .trim()
  .replace(/\/+$/, '')

// A plain https origin and nothing else: it is written into the Content-Security-Policy.
if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(apiUrl)) {
  throw new Error(
    'API_PROXY_TARGET is missing or is not an https address without a path. Add it in Vercel → Settings → Environment Variables, then redeploy.',
  )
}

const CSP_REPORT = 'report-uri /api/security/csp-report'

const contentSecurityPolicy: string = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "style-src 'self' https://accounts.google.com/gsi/style",
  "style-src-elem 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "style-src-attr 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self'",
  [
    "connect-src 'self'",
    apiUrl,
    'https://accounts.google.com/gsi/',
    'https://shopify-staged-uploads.storage.googleapis.com',
    'https://shopify-video-production-core-originals.storage.googleapis.com',
    'https://storage.googleapis.com/threed-models-production/',
  ].join(' '),
  'frame-src https://accounts.google.com/gsi/ https://www.youtube-nocookie.com blob:',
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  'upgrade-insecure-requests',
  CSP_REPORT,
].join('; ')

const contentSecurityPolicyReportOnly: string = [
  "require-trusted-types-for 'script'",
  "img-src 'self' data: blob: https://cdn.shopify.com",
  CSP_REPORT,
].join('; ')

interface Header {
  key: string
  value: string
}

interface HeaderRule {
  source: string
  headers: Header[]
}

const headers: HeaderRule[] = [
  {
    source: '/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: contentSecurityPolicy },
      {
        key: 'Content-Security-Policy-Report-Only',
        value: contentSecurityPolicyReportOnly,
      },
      { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
      { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
      { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      {
        key: 'Permissions-Policy',
        value:
          'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=()',
      },
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
    ],
  },
  {
    source: '/api/(.*)',
    headers: [{ key: 'Cache-Control', value: 'no-store' }],
  },
  // Vite names every built file in /assets after its content, so a file never changes under its
  // name: those may be kept for a year.
  {
    source: '/assets/(.*)',
    headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
  },
  // The page itself (and every deep link, which is the same index.html) and the unhashed files
  // (theme-init.js, the favicon) are checked with the server each time, so a new release is picked
  // up at once and an old page never points at assets that are gone.
  {
    source: '/((?!assets/|api/).*)',
    headers: [{ key: 'Cache-Control', value: 'no-cache' }],
  },
]

// Fail the build with a readable message rather than Vercel's schema error.
for (const rule of headers) {
  for (const header of rule.headers) {
    if (typeof header.value !== 'string' || header.value.trim() === '') {
      throw new Error(
        `vercel.ts: the ${header.key} header for ${rule.source} has no value.`,
      )
    }
  }
}

interface Rewrite {
  source: string
  destination: string
}

// Built as ready strings before `config`, like the headers: Vercel refused the rewrite
// ("rewrites[0] missing required property `destination`") when it was worked out inline.
const apiDestination: string = `${apiUrl}/api/:path*`

const rewrites: Rewrite[] = [
  { source: '/api/:path*', destination: apiDestination },
  { source: '/(.*)', destination: '/index.html' },
]

for (const rule of rewrites) {
  if (typeof rule.destination !== 'string' || rule.destination.trim() === '') {
    throw new Error(`vercel.ts: the rewrite for ${rule.source} has no destination.`)
  }
}

export const config = {
  rewrites,
  headers,
}
