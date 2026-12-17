import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Letter } from 'react-letter'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { useEmailPreview } from '../hooks/useEmailTemplates.ts'

const IMAGE_SCHEMAS = ['http', 'https', 'mailto', 'data']
/** No unsaved fields: the email as it is saved. */
const SAVED = {}
const KEEP_MS = 5 * 60_000

function Picture({ templateKey }: { templateKey: string }) {
  const preview = useEmailPreview(templateKey, SAVED, KEEP_MS)
  if (preview.isError) {
    return (
      <p className="text-text-muted m-0 grid h-full place-items-center px-3 text-center text-[0.76rem]">
        {toUserMessage(preview.error)}
      </p>
    )
  }
  if (!preview.data) {
    return (
      <div
        role="status"
        aria-label="Loading preview"
        className="bg-accent-tint/60 h-full animate-pulse"
      />
    )
  }
  return (
    <div
      aria-hidden="true"
      inert
      // A 640px email at 36%. The frame is a little wider, so its scrollbar is cut off.
      className="pointer-events-none mx-auto h-full w-[230px] overflow-hidden bg-white [&_iframe]:block [&_iframe]:h-[542px] [&_iframe]:w-[660px] [&_iframe]:origin-top-left [&_iframe]:scale-[0.36] [&_iframe]:border-0"
    >
      <Letter
        useIframe
        html={preview.data.html}
        iframeTitle="Email preview"
        allowedSchemas={IMAGE_SCHEMAS}
      />
    </div>
  )
}

/**
 * The picture of an email on its card: the saved email as a small page. It is asked for
 * only once the card is near the screen; clicking it opens the email.
 */
export function CardPreview({
  templateKey,
  name,
  to,
}: {
  templateKey: string
  name: string
  to: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const element = box.current
    if (!element || near) return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true)
      },
      { rootMargin: '200px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [near])

  return (
    <div
      ref={box}
      className="border-border bg-surface relative h-[195px] overflow-hidden rounded-[10px] border"
    >
      {near && <Picture templateKey={templateKey} />}
      <Link
        to={to}
        aria-label={`Open ${name}`}
        className="focus-visible:outline-accent absolute inset-0 focus-visible:outline-2"
      />
    </div>
  )
}
