import { useEffect, useId, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const TIP_WIDTH = 256
const GAP = 8
const EDGE = 8

interface Placement {
  left: number
  top: number
  above: boolean
}

/**
 * A button that can be off with a reason. While `reason` is set it is `aria-disabled` rather than
 * `disabled`, so it can still be hovered and reached with the keyboard: the reason shows in a
 * tooltip on hover or focus (drawn on the page body with fixed positioning, so no card or table
 * can cut it off) and is read by screen readers as the button's description. A click does nothing
 * then. With no reason it is a plain button.
 */
export function ReasonButton({
  reason,
  onClick,
  className,
  opensDialog = false,
  children,
}: Readonly<{
  /** Why the button is off; null when it can be pressed. */
  reason: string | null
  onClick: () => void
  className: string
  /** It opens a window (`aria-haspopup`), while it can be pressed. */
  opensDialog?: boolean
  children: ReactNode
}>) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [place, setPlace] = useState<Placement | null>(null)
  const id = useId()
  const off = reason !== null

  function show() {
    if (!anchor || !off) return
    const box = anchor.getBoundingClientRect()
    const centre = box.left + box.width / 2
    const left = Math.min(
      Math.max(centre - TIP_WIDTH / 2, EDGE),
      Math.max(window.innerWidth - TIP_WIDTH - EDGE, EDGE),
    )
    // Not enough room under the button: open above it instead.
    const above = window.innerHeight - box.bottom < 120 && box.top > 120
    setPlace({ left, top: above ? box.top - GAP : box.bottom + GAP, above })
  }
  const hide = () => setPlace(null)

  useEffect(() => {
    if (!place) return
    const close = () => setPlace(null)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPlace(null)
    }
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [place])

  return (
    <span className="relative inline-flex">
      <button
        ref={setAnchor}
        type="button"
        aria-disabled={off || undefined}
        aria-haspopup={!off && opensDialog ? 'dialog' : undefined}
        aria-describedby={off ? id : undefined}
        onClick={() => {
          if (!off) onClick()
        }}
        onPointerEnter={show}
        onPointerLeave={hide}
        onFocus={show}
        onBlur={hide}
        className={`${className} ${off ? 'cursor-not-allowed opacity-50' : ''}`}
      >
        {children}
      </button>
      {off && (
        <span id={id} className="sr-only">
          {reason}
        </span>
      )}
      {off &&
        place &&
        createPortal(
          <span
            aria-hidden="true"
            style={{
              left: place.left,
              top: place.top,
              width: TIP_WIDTH,
              transform: place.above ? 'translateY(-100%)' : undefined,
            }}
            className="bg-text text-bg pointer-events-none fixed z-[100] rounded-lg px-3.5 py-2.5 text-left text-[0.76rem] leading-relaxed font-medium shadow-lg"
          >
            {reason}
          </span>,
          document.body,
        )}
    </span>
  )
}
