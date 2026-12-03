import type { MediaReorder } from '../hooks/useMediaReorder.ts'

/** What can be done with the pictures' order, how a save is going and why one failed. */
export function MediaOrderNote({ order }: { order: MediaReorder }) {
  if (!order.movable) return null
  const text = order.saving
    ? 'Saving the new order…'
    : order.waiting
      ? 'You can drag the images once the new files have arrived.'
      : 'Drag an image to change its position. The first one is the main image.'

  return (
    <>
      <p role="status" className="text-text-muted m-0 text-[0.75rem]">
        {text}
      </p>
      {order.error && (
        <p role="alert" className="text-danger m-0 text-[0.78rem]">
          {order.error}
        </p>
      )}
    </>
  )
}

/** The mark on the first picture. */
export function MainImageMark() {
  return (
    <span className="bg-accent text-accent-contrast pointer-events-none absolute top-1 left-1 rounded-md px-1.5 py-0.5 text-[0.62rem] font-bold">
      Main
    </span>
  )
}
