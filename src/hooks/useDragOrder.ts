import {
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'

/** How long a finger rests on an item before it is picked up (a quick swipe still scrolls). */
const TOUCH_HOLD_MS = 250
/** A finger that moves this far before the hold is over is scrolling, not dragging. */
const TOUCH_SLOP_PX = 8

interface TouchDrag {
  pointerId: number
  index: number
  x: number
  y: number
  timer: number
  active: boolean
}

/**
 * Dragging items (tiles or table rows) into a new order: `onMove(from, to)` is called once per
 * drop, with the items' places in the list shown.
 *
 * A mouse uses the browser's own drag and drop. A finger or a pen (a phone, a tablet, Chrome's
 * device mode) can't start that, so they use pointer events instead: press and hold an item for
 * a moment, move it over another and let go. A quick swipe still scrolls the page, and while an
 * item is held the page does not scroll under it.
 */
export function useDragOrder(
  enabled: boolean,
  onMove: (from: number, to: number) => void,
) {
  const [from, setFrom] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const group = useId()
  const touch = useRef<TouchDrag | null>(null)
  const overRef = useRef<number | null>(null)
  const moveRef = useRef(onMove)
  useEffect(() => {
    moveRef.current = onMove
  }, [onMove])

  const stop = () => {
    setFrom(null)
    setOver(null)
    overRef.current = null
  }

  // Touch and pen drags: followed on the whole page once they start, so the finger can leave
  // the item it pressed.
  useEffect(() => {
    if (!enabled) return undefined

    /** The item of this list under a point on the screen, if any. */
    function indexAt(x: number, y: number): number | null {
      const item = document
        .elementFromPoint(x, y)
        ?.closest<HTMLElement>('[data-drag-index]')
      if (!item || item.dataset.dragGroup !== group) return null
      const index = Number(item.dataset.dragIndex)
      return Number.isInteger(index) ? index : null
    }

    function end(drop: boolean) {
      const current = touch.current
      if (!current) return
      window.clearTimeout(current.timer)
      touch.current = null
      if (!current.active) return
      const target = overRef.current
      stop()
      if (drop && target !== null && target !== current.index) {
        moveRef.current(current.index, target)
      }
      // The finger lifting over a link or a button must not also open it.
      const swallow = (event: MouseEvent) => {
        event.preventDefault()
        event.stopPropagation()
      }
      window.addEventListener('click', swallow, { capture: true, once: true })
      window.setTimeout(() => window.removeEventListener('click', swallow, true), 400)
    }

    function handleMove(event: PointerEvent) {
      const current = touch.current
      if (!current || event.pointerId !== current.pointerId) return
      if (!current.active) {
        // Moved before the hold was over: the person is scrolling.
        if (
          Math.hypot(event.clientX - current.x, event.clientY - current.y) > TOUCH_SLOP_PX
        ) {
          end(false)
        }
        return
      }
      const index = indexAt(event.clientX, event.clientY)
      overRef.current = index
      setOver(index)
    }

    // While an item is held the page must not scroll (a passive listener could not stop it).
    function handleTouchMove(event: TouchEvent) {
      if (touch.current?.active && event.cancelable) event.preventDefault()
    }
    // A long press would otherwise open the browser's menu for the picture or link.
    function handleContextMenu(event: Event) {
      if (touch.current) event.preventDefault()
    }
    const handleUp = (event: PointerEvent) => {
      if (touch.current?.pointerId === event.pointerId) end(true)
    }
    const handleCancel = (event: PointerEvent) => {
      if (touch.current?.pointerId === event.pointerId) end(false)
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleCancel)
    window.addEventListener('touchmove', handleTouchMove, { passive: false })
    window.addEventListener('contextmenu', handleContextMenu)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleCancel)
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('contextmenu', handleContextMenu)
      if (touch.current) window.clearTimeout(touch.current.timer)
      touch.current = null
    }
  }, [enabled, group])

  return {
    enabled,
    move: onMove,
    /** The handlers of one item; none while dragging is off. */
    itemProps: (index: number) =>
      enabled
        ? {
            'data-drag-index': index,
            'data-drag-group': group,
            draggable: true,
            onDragStart: (event: DragEvent) => {
              // Firefox starts no drag without some data.
              event.dataTransfer.setData('text/plain', String(index))
              event.dataTransfer.effectAllowed = 'move'
              setFrom(index)
            },
            onDragOver: (event: DragEvent) => {
              // Only this list's own items can be dropped here (not files or text).
              if (from === null) return
              event.preventDefault()
              setOver(index)
            },
            onDrop: (event: DragEvent) => {
              if (from === null) return
              event.preventDefault()
              if (from !== index) onMove(from, index)
              stop()
            },
            onDragEnd: stop,
            onPointerDown: (event: ReactPointerEvent) => {
              // The mouse has the browser's own drag and drop (above).
              if (event.pointerType === 'mouse' || !event.isPrimary) return
              if (touch.current) window.clearTimeout(touch.current.timer)
              const pressed: TouchDrag = {
                pointerId: event.pointerId,
                index,
                x: event.clientX,
                y: event.clientY,
                active: false,
                timer: window.setTimeout(() => {
                  if (touch.current !== pressed) return
                  pressed.active = true
                  overRef.current = index
                  setFrom(index)
                  setOver(index)
                }, TOUCH_HOLD_MS),
              }
              touch.current = pressed
            },
          }
        : {},
    itemClass: (index: number) =>
      `${enabled ? 'select-none [-webkit-touch-callout:none]' : ''} ${
        from === index
          ? 'opacity-40'
          : from !== null && over === index
            ? 'bg-accent-tint outline-accent outline-2 -outline-offset-2 outline-dashed'
            : ''
      }`.trim(),
  }
}

export type DragOrder = ReturnType<typeof useDragOrder>
