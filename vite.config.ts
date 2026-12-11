/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type ProxyOptions } from 'vite'

// Sharing the dev server with other people: `npm run dev:share` (or `preview:share`) listens on
// every network interface instead of only localhost, so a colleague on the same Wi-Fi / network
// can open http://<your-ip>:5173. A public tunnel (ngrok, Cloudflare, localtunnel) reaches the
// server under its own host name, which Vite refuses unless it is listed here — so the common
// tunnel domains are allowed. IP addresses and `localhost` are always allowed by Vite.
const sharedHosts = [
  '.ngrok-free.app',
  '.ngrok-free.dev',
  '.ngrok.io',
  '.trycloudflare.com',
  '.loca.lt',
  '192.168.0.94',
]

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  // The backend only allows CORS from its own deployed origins, so in dev (and `vite preview`)
  // the browser talks to same-origin `/api` and Vite forwards it to the address in `.env`.
  const target = loadEnv(mode, process.cwd(), '').API_PROXY_TARGET
  if (command === 'serve' && mode !== 'test' && !target) {
    throw new Error('API_PROXY_TARGET is not set. Add it to .env (see .env.example).')
  }
  const apiProxy: Record<string, ProxyOptions> = target
    ? { '/api': { target, changeOrigin: true } }
    : {}

  return {
    plugins: [tailwindcss(), react()],
    server: { proxy: apiProxy, allowedHosts: sharedHosts },
    preview: { proxy: apiProxy, allowedHosts: sharedHosts },
    // Never ship source maps to production: they publish the original source
    // (comments, structure, endpoints) to anyone who opens dev tools.
    build: { sourcemap: false },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      globals: true,
      css: true,
      // Every test file runs in its own worker (jsdom + the whole app), so on a slower or busier
      // machine — a laptop on battery, a Mac running the editor and a browser alongside — the
      // 5 s default is too tight: first renders and the lazily loaded editors/lightbox then fail
      // with a timeout although nothing is wrong. Generous limits cost nothing when it is fast.
      testTimeout: 30_000,
      hookTimeout: 60_000,
    },
  }
})
