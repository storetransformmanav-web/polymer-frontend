import { combineReducers, configureStore, type UnknownAction } from '@reduxjs/toolkit'
import { env } from '../../config/env.ts'
import {
  endSessionRequests,
  setSessionActive,
  setUnauthorizedHandler,
} from '../../lib/api/client.ts'
import { setCsrfToken } from '../../lib/api/csrf.ts'
import { queryClient } from '../queryClient.ts'
import {
  authReducer,
  sessionEnded,
  SESSION_ACTIVITY_KEY,
  SESSION_STORAGE_KEY,
  type Session,
} from './authSlice.ts'
import { collectionsReducer } from './collectionsSlice.ts'
import { customersReducer } from './customersSlice.ts'
import { inventoryReducer } from './inventorySlice.ts'
import { notificationsReducer } from './notificationsSlice.ts'
import { ordersReducer } from './ordersSlice.ts'
import { loadProductMedia, saveProductMedia } from './productMediaStorage.ts'
import { productMediaRestored, productsReducer } from './productsSlice.ts'
import { shopReducer } from './shopSlice.ts'
import {
  PRIVACY_STORAGE_KEY,
  SIDEBAR_STORAGE_KEY,
  THEME_STORAGE_KEY,
  uiReducer,
} from './uiSlice.ts'

type ProductsState = ReturnType<typeof productsReducer>

/**
 * What to remember of the files still being processed: the ones added by address, and the
 * chosen-from-the-computer files the store already has (their in-memory previews can't survive
 * a refresh, so they come back as the store's own addresses, like any other waiting file).
 */
function waitingMedia(products: ProductsState): ProductsState['pendingMedia'] {
  let merged: ProductsState['pendingMedia'] | null = null
  for (const [id, local] of Object.entries(products.localMedia)) {
    if (products.pendingMedia[id]) continue
    const items = local.items.flatMap((item) =>
      item.status === 'sent' && item.resourceUrl?.startsWith('https://')
        ? [{ url: item.resourceUrl, media_type: item.mediaType }]
        : [],
    )
    if (items.length === 0) continue
    merged ??= { ...products.pendingMedia }
    merged[id] = {
      items,
      baseline: local.baseline,
      startedAt: local.startedAt,
      // They are still to be moved to the front once the store has them, after a refresh too.
      ...(local.leading ? { leading: true, placed: local.placed ?? 0 } : {}),
    }
  }
  return merged ?? products.pendingMedia
}

const appReducer = combineReducers({
  ui: uiReducer,
  auth: authReducer,
  products: productsReducer,
  customers: customersReducer,
  collections: collectionsReducer,
  inventory: inventoryReducer,
  orders: ordersReducer,
  shop: shopReducer,
  notifications: notificationsReducer,
})

/**
 * Leaving a session — signing out, a 401, a failed session check, becoming another user —
 * empties every slice that holds that person's data, whichever action caused it.
 */
function rootReducer(
  state: ReturnType<typeof appReducer> | undefined,
  action: UnknownAction,
) {
  const next = appReducer(state, action)
  const before = state?.auth.session
  if (!before || next.auth.session?.user.id === before.user.id) return next
  return appReducer({ auth: next.auth, ui: next.ui } as ReturnType<typeof appReducer>, {
    type: 'session/left',
  })
}

/**
 * What is written to localStorage: only what the app needs to draw itself again — no name, email,
 * phone or sign-in history, the switched-from admin's included. `GET /auth/me` gives them back.
 */
function storedSession(session: Session): Session {
  const { switchedBy, user, ...rest } = session
  return {
    ...rest,
    user: { ...user, email: null, full_name: null, phone: null, last_login_at: null },
    ...(switchedBy ? { switchedBy: { expires_at: switchedBy.expires_at } } : {}),
  }
}

/** Whether the same person may now see something different. */
function accessChanged(before: Session, after: Session): boolean {
  return (
    before.user.role !== after.user.role ||
    JSON.stringify(before.user.permissions) !== JSON.stringify(after.user.permissions) ||
    // The stores this person may use: what was read for a store they lost must not stay.
    JSON.stringify(before.user.shop_keys) !== JSON.stringify(after.user.shop_keys)
  )
}

/**
 * Builds a fresh, fully-configured store (reducers + the localStorage
 * persistence subscription below). The app uses the single `store`
 * instance exported from this file; tests call this factory directly
 * to get an isolated store per test instead of sharing — and having
 * to manually reset — the app's singleton.
 */
export function createAppStore() {
  const appStore = configureStore({
    // The extension can read the whole state — the signed-in user and customers included — so it
    // is only connected while developing.
    devTools: env.isDev,
    reducer: rootReducer,
  })

  // Persist the `ui` slice to localStorage whenever it changes — the
  // single place this app writes UI preferences back to storage,
  // mirroring what each hook used to do on its own before this state
  // moved into Redux. The signed-in user (never a token — the session is a cookie) is
  // persisted the same way, and whether there is a session is mirrored into apiClient.
  // Images the store was still working on when the page was last left (see
  // productMediaStorage.ts) come back, so a refresh doesn't show "No images".
  if (appStore.getState().auth.session) {
    const saved = loadProductMedia()
    if (saved) appStore.dispatch(productMediaRestored(saved))
  }
  // What is saved changes only when one of these does (`waitingMedia` builds a new object).
  let lastPending: ProductsState['pendingMedia'] | null = null
  let lastLocal: ProductsState['localMedia'] | null = null
  let lastWaiting: ProductsState['pendingMedia'] = {}
  const pickProductMedia = (products: ProductsState) => {
    if (products.pendingMedia !== lastPending || products.localMedia !== lastLocal) {
      lastPending = products.pendingMedia
      lastLocal = products.localMedia
      lastWaiting = waitingMedia(products)
    }
    return {
      pendingMedia: lastWaiting,
      removedMedia: products.removedMedia,
      previewImages: products.previewImages,
    }
  }
  let previousMedia = pickProductMedia(appStore.getState().products)

  let previousUi = appStore.getState().ui
  let previousSession = appStore.getState().auth.session
  setSessionActive(previousSession !== null)
  // A 401 while signed in means the session expired, was revoked or was ended by the server: the
  // user is cleared and the login page opens with the API's own message.
  setUnauthorizedHandler((message) => appStore.dispatch(sessionEnded(message)))

  appStore.subscribe(() => {
    const { ui, auth, products } = appStore.getState()

    if (auth.session !== previousSession) {
      const otherUser =
        previousSession !== null &&
        auth.session !== null &&
        previousSession.user.id !== auth.session.user.id
      const permissionsChanged =
        !otherUser &&
        previousSession !== null &&
        auth.session !== null &&
        accessChanged(previousSession, auth.session)
      previousSession = auth.session
      setSessionActive(auth.session !== null)
      // The CSRF token belongs to the session: gone with it (and never written anywhere).
      if (!auth.session) setCsrfToken(null)
      // Signing out (or an expired session) must not leave anything the last
      // user was allowed to see — activity logs, user lists — in memory for
      // the next one. (The Redux caches reset themselves on `sessionCleared`.)
      if (!auth.session || otherUser) {
        endSessionRequests()
        queryClient.clear()
      } else if (permissionsChanged) {
        // What was read under the old role or permissions goes; screens on show ask again.
        void queryClient.resetQueries()
      }
      try {
        if (auth.session) {
          window.localStorage.setItem(
            SESSION_STORAGE_KEY,
            JSON.stringify(storedSession(auth.session)),
          )
        } else {
          window.localStorage.removeItem(SESSION_STORAGE_KEY)
          // Left by an older version, which kept an idle clock (there is no idle sign-out now).
          window.localStorage.removeItem(SESSION_ACTIVITY_KEY)
        }
        // The order a person dragged collection products into is theirs (it names product ids):
        // it does not stay for the next person on this browser. Theme, sidebar and column choices
        // are plain preferences and stay.
        if (!auth.session || otherUser) {
          window.localStorage.removeItem('polymer-crm:collection-arrangements')
          window.sessionStorage.removeItem('polymer-crm:payroll-filters')
        }
      } catch {
        // localStorage unavailable — the session just won't survive a reload.
      }
    }

    const media = pickProductMedia(products)
    if (
      media.pendingMedia !== previousMedia.pendingMedia ||
      media.removedMedia !== previousMedia.removedMedia ||
      media.previewImages !== previousMedia.previewImages
    ) {
      previousMedia = media
      saveProductMedia(media)
    }

    if (ui.theme !== previousUi.theme) {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, ui.theme)
      } catch {
        // localStorage unavailable (private browsing, etc.) — the theme
        // still applies for this session via the Redux store.
      }
    }

    if (ui.sidebarCollapsed !== previousUi.sidebarCollapsed) {
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(ui.sidebarCollapsed))
      } catch {
        // localStorage unavailable — collapse state just won't persist.
      }
    }

    if (ui.privacyMode !== previousUi.privacyMode) {
      try {
        window.localStorage.setItem(PRIVACY_STORAGE_KEY, String(ui.privacyMode))
      } catch {
        // localStorage unavailable — privacy mode just won't persist.
      }
    }

    previousUi = ui
  })

  return appStore
}

export const store = createAppStore()

export type AppStore = ReturnType<typeof createAppStore>
export type RootState = ReturnType<AppStore['getState']>
export type AppDispatch = AppStore['dispatch']
