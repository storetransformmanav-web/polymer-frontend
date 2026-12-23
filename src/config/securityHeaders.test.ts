/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

/**
 * Locks in the security headers deployed by vercel.ts, so a well-meant
 * edit (say, adding 'unsafe-inline' to make something work) can't quietly
 * remove the protection. Verified end to end in a real browser when added.
 */

// A stand-in backend: the real address lives only in the environment.
const API_URL = 'https://api.example.com'
vi.stubEnv('API_PROXY_TARGET', API_URL)
const { config } = await import('../../vercel.ts')

function headersFor(source: string): Record<string, string> {
  const rule = config.headers.find((header) => header.source === source)
  return Object.fromEntries((rule?.headers ?? []).map(({ key, value }) => [key, value]))
}

/** Parses a CSP header into { directive: [sources…] }. */
function parseCsp(csp: string): Record<string, string[]> {
  return Object.fromEntries(
    csp
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [name, ...sources] = part.split(/\s+/)
        return [name, sources]
      }),
  )
}

const everyPage = headersFor('/(.*)')
const csp = parseCsp(everyPage['Content-Security-Policy'] ?? '')

describe('vercel.ts security headers', () => {
  it('sends the standard hardening headers on every page', () => {
    expect(everyPage['X-Content-Type-Options']).toBe('nosniff')
    expect(everyPage['X-Frame-Options']).toBe('DENY')
    expect(everyPage['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
    expect(everyPage['Strict-Transport-Security']).toMatch(/max-age=\d{7,}/)
    expect(everyPage['Permissions-Policy']).toContain('camera=()')
    expect(everyPage['Permissions-Policy']).toContain('microphone=()')
    expect(everyPage['Permissions-Policy']).toContain('geolocation=()')
  })

  it('never lets scripts run inline or via eval — the core XSS protection', () => {
    const scriptSources = csp['script-src'] ?? []

    expect(scriptSources).toContain("'self'")
    expect(scriptSources).not.toContain("'unsafe-inline'")
    expect(scriptSources).not.toContain("'unsafe-eval'")
    expect(scriptSources).not.toContain('*')
    expect(scriptSources).not.toContain('https:')
    // The only third-party script is Google's sign-in, pinned to its exact path.
    expect(scriptSources.filter((source) => source !== "'self'")).toEqual([
      'https://accounts.google.com/gsi/client',
    ])
  })

  it('denies everything by default and blocks plugins, framing and base-tag hijacking', () => {
    expect(csp['default-src']).toEqual(["'self'"])
    expect(csp['object-src']).toEqual(["'none'"])
    expect(csp['frame-ancestors']).toEqual(["'none'"])
    expect(csp['base-uri']).toEqual(["'self'"])
    expect(csp['form-action']).toEqual(["'self'"])
  })

  it('only allows the API calls and frames the app really needs', () => {
    // Own site (the /api proxy), the backend (for direct calls when
    // VITE_API_BASE_URL is the full backend URL), and Google sign-in — nothing else,
    // so injected code can't send data to an attacker's server. Frames: Google sign-in,
    // and YouTube's privacy-friendly player for videos in the description editor.
    expect(csp['connect-src']).toEqual([
      "'self'",
      API_URL,
      'https://accounts.google.com/gsi/',
      // Shopify's own upload buckets (pictures, videos, 3D models), where a file chosen from the
      // computer goes. Exact names: `*.storage.googleapis.com` would also allow a bucket anybody
      // can create, so injected code could post the session token to it.
      'https://shopify-staged-uploads.storage.googleapis.com',
      'https://shopify-video-production-core-originals.storage.googleapis.com',
      'https://storage.googleapis.com/threed-models-production/',
    ])
    expect((csp['connect-src'] ?? []).join(' ')).not.toContain('*')
    expect(csp['frame-src']).toEqual([
      'https://accounts.google.com/gsi/',
      'https://www.youtube-nocookie.com',
      // The payslip PDF preview: fetched with the login, then shown from memory.
      'blob:',
    ])
  })

  it('lets the page show previews of files chosen from the computer (blob: addresses)', () => {
    // Without blob: the preview of a chosen picture or video is blocked on the live site.
    expect(csp['img-src']).toContain('blob:')
    expect(csp['media-src']).toContain('blob:')
    expect(csp['img-src']).not.toContain('*')
  })

  it('allows inline styles only because Google’s sign-in button needs them (never scripts)', () => {
    expect(csp['style-src-attr']).toEqual(["'unsafe-inline'"])
    expect(csp['style-src-elem']).toContain("'unsafe-inline'")
    expect(csp['style-src']).not.toContain("'unsafe-inline'")
  })

  it('does not allow inline scripts in the HTML shell (theme init is an external file)', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8')
    const inlineScripts = [
      ...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g),
    ].filter(([, attributes, body]) => !/\bsrc=/.test(attributes) && body.trim() !== '')

    expect(inlineScripts).toHaveLength(0)
  })

  it('isolates the window from other sites, while Google’s sign-in popup keeps working', () => {
    expect(everyPage['Cross-Origin-Opener-Policy']).toBe('same-origin-allow-popups')
    expect(everyPage['Cross-Origin-Resource-Policy']).toBe('same-origin')
    expect(everyPage['X-Permitted-Cross-Domain-Policies']).toBe('none')
    expect(csp['upgrade-insecure-requests']).toEqual([])
  })

  it('tries the next tightening in report-only mode first: nothing it reports is blocked', () => {
    const trial = parseCsp(everyPage['Content-Security-Policy-Report-Only'] ?? '')
    expect(trial['require-trusted-types-for']).toEqual(["'script'"])
    expect(trial['img-src']).toContain('https://cdn.shopify.com')
  })

  it('sends what either policy blocks (or would block) to the API, to be seen in the activity log', () => {
    const trial = parseCsp(everyPage['Content-Security-Policy-Report-Only'] ?? '')
    expect(csp['report-uri']).toEqual(['/api/security/csp-report'])
    expect(trial['report-uri']).toEqual(['/api/security/csp-report'])
  })

  it('keeps API responses out of shared caches', () => {
    expect(headersFor('/api/(.*)')['Cache-Control']).toBe('no-store')
  })

  it('forwards /api to the backend before the single-page-app fallback', () => {
    const sources = config.rewrites.map((rewrite) => rewrite.source)

    expect(sources.indexOf('/api/:path*')).toBeGreaterThanOrEqual(0)
    expect(sources.indexOf('/api/:path*')).toBeLessThan(sources.indexOf('/(.*)'))
  })
})

describe('vercel.ts caching', () => {
  it('keeps hashed build files for a year and never lets the page or the API be kept', () => {
    expect(headersFor('/assets/(.*)')['Cache-Control']).toBe(
      'public, max-age=31536000, immutable',
    )
    expect(headersFor('/api/(.*)')['Cache-Control']).toBe('no-store')
    const page = headersFor('/((?!assets/|api/).*)')['Cache-Control']
    expect(page).toBe('no-cache')
  })

  it('never marks anything outside /assets as immutable', () => {
    for (const rule of config.headers) {
      if (rule.source === '/assets/(.*)') continue
      for (const header of rule.headers) {
        expect(header.value).not.toMatch(/immutable/)
      }
    }
  })
})

describe('what is deployed', () => {
  it('builds no source maps and uploads no environment or key files', () => {
    expect(readFileSync('vite.config.ts', 'utf8')).toMatch(/sourcemap:\s*false/)
    const ignore = readFileSync('.vercelignore', 'utf8')
    for (const name of ['.env', '.git', '*.pem', '*.key']) {
      expect(ignore.split(/\r?\n/)).toContain(name)
    }
  })
})
