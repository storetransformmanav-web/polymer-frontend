import { useEffect, useRef, useState } from 'react'
import type { NotificationTone } from '../store/notificationsSlice.ts'
import { IconAction } from '../../components/ui/IconAction.tsx'
import { BellIcon, CheckIcon, TrashIcon } from '../../components/ui/icons.tsx'
import { useNotifications } from '../../hooks/useNotifications.ts'
import { formatUpdatedAt } from '../../lib/storeTime.ts'

const SQUARE: Record<NotificationTone, string> = {
  success: 'bg-success',
  danger: 'bg-danger',
  warning: 'bg-warning',
  info: 'bg-info',
  neutral: 'bg-border-strong',
}

/**
 * The bell in the top bar: it keeps what syncs, imports and exports reported (the pills beside
 * their buttons go away after a few seconds, the bell keeps the result until it is read). The
 * card opens under the icon; **Mark all read** greys what was seen, **Clear all** empties the list.
 * Opening it changes nothing by itself. It closes on Escape and on a click outside.
 */
export function NotificationBell() {
  const { items, unread, markAllRead, clearAll } = useNotifications()
  const [open, setOpen] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return undefined
    const tick = window.setInterval(() => setNow(new Date()), 30_000)
    function onPointerDown(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.clearInterval(tick)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  return (
    <div
      ref={root}
      className="relative shrink-0"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          setOpen(false)
          button.current?.focus()
        }
      }}
    >
      <button
        ref={button}
        type="button"
        onClick={() => {
          setNow(new Date())
          setOpen((current) => !current)
        }}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        title="Notifications"
        className={`relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
          open
            ? 'border-accent bg-accent-tint text-accent'
            : 'border-border bg-surface text-text-muted hover:border-accent'
        }`}
      >
        <BellIcon width={17} height={17} />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="bg-danger absolute -top-1 -right-1 inline-flex min-w-4 items-center justify-center rounded-full px-1 text-[0.62rem] leading-4 font-bold text-white"
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notifications"
          className="border-border bg-surface absolute top-full right-0 z-30 mt-2 w-[22rem] max-w-[calc(100vw-1.5rem)] border shadow-lg"
        >
          <div className="border-border flex items-center justify-between gap-3 border-b px-4 py-3">
            <h2 className="text-text m-0 text-[0.95rem] font-bold">Notifications</h2>
            <div className="flex items-center gap-2">
              <IconAction
                label="Mark all read"
                icon={CheckIcon}
                onClick={markAllRead}
                disabled={unread === 0}
              />
              <IconAction
                label="Clear all"
                icon={TrashIcon}
                tone="danger"
                onClick={clearAll}
                disabled={items.length === 0}
              />
            </div>
          </div>

          {items.length === 0 ? (
            <p className="text-text-muted m-0 px-4 py-8 text-center text-[0.85rem]">
              No notifications yet. Sync, import and export results will appear here.
            </p>
          ) : (
            <ul className="m-0 max-h-96 list-none overflow-y-auto p-0">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`border-border flex gap-3 border-b px-4 py-3 last:border-b-0 ${
                    item.read ? '' : 'bg-accent-tint/40'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 ${item.read ? 'bg-border-strong' : SQUARE[item.tone]}`}
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-text m-0 text-[0.85rem] break-words ${item.read ? 'font-medium' : 'font-bold'}`}
                    >
                      {item.title}
                    </p>
                    <p className="text-text-muted m-0 mt-0.5 text-[0.75rem] break-words">
                      {[
                        item.detail,
                        formatUpdatedAt(new Date(item.at).toISOString(), now),
                      ]
                        .filter(Boolean)
                        .join('. ')}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
