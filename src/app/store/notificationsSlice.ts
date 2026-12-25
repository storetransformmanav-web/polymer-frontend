import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

/** The colour of a notification's square: how it went (or how much it needs attention). */
export type NotificationTone = 'success' | 'danger' | 'warning' | 'info' | 'neutral'

export interface AppNotification {
  id: string
  tone: NotificationTone
  /** One short line: "Orders sync finished". */
  title: string
  /** The line under it: "38 orders updated." */
  detail: string
  /** When it happened (epoch ms). */
  at: number
  read: boolean
}

export interface NewNotification {
  /** The same key is only ever added once (a result that is drawn again is not a new one). */
  key: string
  tone: NotificationTone
  title: string
  detail?: string
}

export interface NotificationsState {
  items: AppNotification[]
  /** Keys already added, so a repeat (even after Clear all) is ignored. */
  seen: string[]
}

/** The bell keeps this many; the oldest go first. */
export const MAX_NOTIFICATIONS = 50
const MAX_SEEN = 200

const initialState: NotificationsState = { items: [], seen: [] }

let counter = 0

/**
 * What happened while the person was working — syncs, imports, exports — kept until read and
 * cleared. Client-owned state (nothing here is fetched), emptied with every other slice when the
 * session ends. It holds counts and the backend's own messages, never record details.
 */
const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    notificationAdded(state, action: PayloadAction<NewNotification & { at?: number }>) {
      const { key, tone, title, detail, at } = action.payload
      if (state.seen.includes(key)) return
      state.seen.push(key)
      if (state.seen.length > MAX_SEEN) state.seen.splice(0, state.seen.length - MAX_SEEN)
      counter += 1
      state.items.unshift({
        id: `${at ?? Date.now()}-${counter}`,
        tone,
        title,
        detail: detail ?? '',
        at: at ?? Date.now(),
        read: false,
      })
      if (state.items.length > MAX_NOTIFICATIONS) state.items.length = MAX_NOTIFICATIONS
    },
    notificationsMarkedRead(state) {
      for (const item of state.items) item.read = true
    },
    notificationsCleared(state) {
      state.items = []
    },
  },
})

export const { notificationAdded, notificationsMarkedRead, notificationsCleared } =
  notificationsSlice.actions
export const notificationsReducer = notificationsSlice.reducer
