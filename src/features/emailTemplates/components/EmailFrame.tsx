import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Letter } from 'react-letter'

const IMAGE_SCHEMAS = ['http', 'https', 'mailto', 'data']

/** The width the email is laid out at for the Phone view, before it is shrunk to fit. */
const PHONE_EMAIL_WIDTH = 480

/**
 * The email, cleaned by `react-letter` and drawn in its iframe (no scripts or forms).
 *
 * The emails are wider than a phone screen, and a phone's mail app shrinks them to fit instead of
 * scrolling sideways — so the Phone view lays the email out at {@link PHONE_EMAIL_WIDTH} and scales
 * it down to the frame.
 */
export function EmailFrame({
  html,
  phone,
  busy,
}: {
  html: string
  phone: boolean
  busy: boolean
}) {
  const screen = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.72)

  useEffect(() => {
    const box = screen.current
    if (!box || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? 0
      // Zero while its tab is hidden.
      if (width > 0) setScale(Math.min(1, width / PHONE_EMAIL_WIDTH))
    })
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      aria-busy={busy}
      className={`h-[28rem] w-full lg:@[60rem]:h-auto ${
        phone
          ? 'border-border-strong max-w-[24rem] overflow-hidden rounded-2xl border-[6px] bg-white'
          : ''
      } ${busy ? 'opacity-60' : ''}`}
    >
      <div
        ref={screen}
        style={{ '--scale': scale } as CSSProperties}
        className={`h-full overflow-hidden [&_iframe]:block [&_iframe]:bg-white [&>div]:h-full ${
          phone
            ? // Sizes must match PHONE_EMAIL_WIDTH.
              '[&_iframe]:h-[calc(100%/var(--scale))] [&_iframe]:w-[480px] [&_iframe]:origin-top-left [&_iframe]:scale-(--scale) [&_iframe]:border-0'
            : '[&_iframe]:border-border [&_iframe]:h-full [&_iframe]:w-full [&_iframe]:border'
        }`}
      >
        <Letter
          useIframe
          html={html}
          iframeTitle="Email preview"
          // A logo built into the email (`data:`) would otherwise be stripped.
          allowedSchemas={IMAGE_SCHEMAS}
        />
      </div>
    </div>
  )
}
