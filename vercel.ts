/// <reference types="node" />
/**
 * Vercel's settings for the live site, in place of `vercel.json` (which cannot read variables).
 * The backend's address comes from `API_PROXY_TARGET`: set it in Vercel → Settings →
 * Environment Variables, and redeploy after changing it.
 */
const apiUrl = (process.env.API_PROXY_TARGET ?? '').trim().replace(/\/+$/, '')

// A plain https origin and nothing else: it is written into the Content-Security-Policy.
if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(apiUrl)) {
  throw new Error(
    'API_PROXY_TARGET is missing or is not an https address without a path. Add it in Vercel → Settings → Environment Variables, then redeploy.',
  )
}

export const config = {
  rewrites: [
    {
      source: '/api/:path*',
      destination: `${apiUrl}/api/:path*`,
    },
    {
      source: '/(.*)',
      destination: '/index.html',
    },
  ],
  headers: [
    {
      source: '/(.*)',
      headers: [
        {
          key: 'Content-Security-Policy',
          value: `default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' https://accounts.google.com/gsi/style; style-src-elem 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; style-src-attr 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' blob: https:; font-src 'self'; connect-src 'self' ${apiUrl} https://accounts.google.com/gsi/ https://shopify-staged-uploads.storage.googleapis.com https://shopify-video-production-core-originals.storage.googleapis.com https://storage.googleapis.com/threed-models-production/; frame-src https://accounts.google.com/gsi/ https://www.youtube-nocookie.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests; report-uri /api/security/csp-report`,
        },
        {
          key: 'Content-Security-Policy-Report-Only',
          value:
            "require-trusted-types-for 'script'; img-src 'self' data: blob: https://cdn.shopify.com; report-uri /api/security/csp-report",
        },
        {
          key: 'Cross-Origin-Opener-Policy',
          value: 'same-origin-allow-popups',
        },
        {
          key: 'Cross-Origin-Resource-Policy',
          value: 'same-origin',
        },
        {
          key: 'X-Permitted-Cross-Domain-Policies',
          value: 'none',
        },
        {
          key: 'X-Content-Type-Options',
          value: 'nosniff',
        },
        {
          key: 'X-Frame-Options',
          value: 'DENY',
        },
        {
          key: 'Referrer-Policy',
          value: 'strict-origin-when-cross-origin',
        },
        {
          key: 'Permissions-Policy',
          value:
            'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=()',
        },
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains',
        },
      ],
    },
    {
      source: '/api/(.*)',
      headers: [
        {
          key: 'Cache-Control',
          value: 'no-store',
        },
      ],
    },
  ],
}
