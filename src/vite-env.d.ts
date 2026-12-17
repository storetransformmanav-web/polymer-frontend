/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_GOOGLE_CLIENT_ID?: string
  readonly VITE_BLOCK_DEVTOOLS?: string
  readonly VITE_SECURITY_EVENTS_PATH?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
