import { useCallback, useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../app/store/hooks.ts'
import {
  notificationAdded,
  notificationsCleared,
  notificationsMarkedRead,
  type NewNotification,
} from '../app/store/notificationsSlice.ts'

/** The bell's list, newest first, with what the two buttons do. */
export function useNotifications() {
  const dispatch = useAppDispatch()
  const items = useAppSelector((state) => state.notifications.items)
  const unread = items.reduce((sum, item) => sum + (item.read ? 0 : 1), 0)
  return {
    items,
    unread,
    markAllRead: useCallback(() => dispatch(notificationsMarkedRead()), [dispatch]),
    clearAll: useCallback(() => dispatch(notificationsCleared()), [dispatch]),
  }
}

/** Adds one notification (the same `key` is only ever added once). */
export function useNotify() {
  const dispatch = useAppDispatch()
  return useCallback(
    (notification: NewNotification) => dispatch(notificationAdded(notification)),
    [dispatch],
  )
}

/**
 * Puts a result in the bell the moment it appears: pass what a sync / import / export ended with
 * (or `null` while there is nothing). It is added once per `key`, so the result that stays
 * beside a button for a few seconds — and is drawn again — is still one notification.
 */
export function useNotifyResult(result: NewNotification | null) {
  const notify = useNotify()
  const key = result?.key ?? null
  const tone = result?.tone
  const title = result?.title
  const detail = result?.detail
  useEffect(() => {
    if (key !== null && tone && title) notify({ key, tone, title, detail })
    // The slice ignores a key it has seen, so a re-run for a changed word is harmless.
  }, [key, tone, title, detail, notify])
}
