import { useState, type DragEvent } from 'react'

/**
 * Dragging items (tiles or table rows) into a new order with the browser's own drag and drop:
 * `onMove(from, to)` is called once per drop, with the items' places in the list shown.
 */
export function useDragOrder(
  enabled: boolean,
  onMove: (from: number, to: number) => void,
) {
  const [from, setFrom] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const stop = () => {
    setFrom(null)
    setOver(null)
  }

  return {
    enabled,
    move: onMove,
    /** The handlers of one item; none while dragging is off. */
    itemProps: (index: number) =>
      enabled
        ? {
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
          }
        : {},
    itemClass: (index: number) =>
      from === index
        ? 'opacity-40'
        : from !== null && over === index
          ? 'bg-accent-tint outline-accent outline-2 -outline-offset-2 outline-dashed'
          : '',
  }
}

export type DragOrder = ReturnType<typeof useDragOrder>
