import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Dialog } from '../../../components/ui/Dialog.tsx'

const THUMB = 'border-border bg-surface size-8 rounded-md border object-contain'

/** One picture opened larger in a small centred dialog. */
export function PictureDialog({
  title,
  url,
  onClose,
}: {
  title: string
  url: string
  onClose: () => void
}) {
  return (
    <Dialog
      title={title}
      role="dialog"
      onClose={onClose}
      closeButton
      footer={
        <button
          type="button"
          data-autofocus
          onClick={onClose}
          className="border-border hover:bg-accent-tint/60 h-9 rounded-lg border px-4 text-[0.85rem] font-medium"
        >
          Close
        </button>
      }
    >
      <img
        src={url}
        alt=""
        referrerPolicy="no-referrer"
        className="bg-surface mx-auto max-h-[60svh] max-w-full object-contain"
      />
    </Dialog>
  )
}

function Picture({ url }: { url: string }) {
  return (
    <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" className={THUMB} />
  )
}

/**
 * The pictures one change added or took away, for the "What changed" column: the first three as
 * small pictures, then a "+N" button that opens a small dropdown right there with every picture.
 * A picture opens larger in a dialog. With `interactive` off (inside a card that is itself a
 * button) they are plain pictures and a "+N" count.
 */
export function ImageStrip({
  label,
  urls,
  tone,
  interactive = true,
}: {
  label: string
  urls: string[]
  tone: string
  interactive?: boolean
}) {
  const [menu, setMenu] = useState<{ top: number; left: number } | null>(null)
  const [large, setLarge] = useState<string | null>(null)
  const more = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(null)
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (panel.current?.contains(target) || more.current?.contains(target)) return
      close()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [menu])

  if (urls.length === 0) return null
  const shown = urls.slice(0, 3)
  const rest = urls.length - shown.length

  const openMenu = () => {
    const rect = more.current?.getBoundingClientRect()
    if (!rect) return
    const width = 256
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
    const below = window.innerHeight - rect.bottom > 220
    setMenu({ top: below ? rect.bottom + 6 : Math.max(8, rect.top - 6 - 220), left })
  }

  return (
    <span className="flex flex-col gap-1">
      <span className={`text-[0.7rem] font-semibold ${tone}`}>
        {label} ({urls.length})
      </span>
      <span className="flex items-center gap-1.5">
        {shown.map((url, index) =>
          interactive ? (
            <button
              key={url}
              type="button"
              onClick={() => setLarge(url)}
              aria-label={`View ${label.toLowerCase()} picture ${index + 1}`}
              className="focus-visible:outline-accent cursor-zoom-in rounded-md focus-visible:outline-2"
            >
              <Picture url={url} />
            </button>
          ) : (
            <Picture key={url} url={url} />
          ),
        )}
        {rest > 0 &&
          (interactive ? (
            <button
              ref={more}
              type="button"
              aria-haspopup="true"
              aria-expanded={menu !== null}
              aria-label={`Show all ${urls.length} ${label.toLowerCase()} pictures`}
              onClick={() => (menu ? setMenu(null) : openMenu())}
              className="border-border bg-bg text-text-muted hover:border-accent hover:text-accent flex size-8 cursor-pointer items-center justify-center rounded-md border text-[0.72rem] font-bold"
            >
              +{rest}
            </button>
          ) : (
            <span className="text-text-muted text-[0.72rem] font-bold">+{rest}</span>
          ))}
      </span>
      {menu
        ? createPortal(
            <div
              ref={panel}
              role="dialog"
              aria-label={`All ${label.toLowerCase()} pictures`}
              style={{ top: menu.top, left: menu.left, width: 256 }}
              className="border-border bg-surface fixed z-50 max-h-56 overflow-auto rounded-lg border p-2 shadow-lg"
            >
              <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0">
                {urls.map((url, index) => (
                  <li key={url}>
                    <button
                      type="button"
                      onClick={() => {
                        setMenu(null)
                        setLarge(url)
                      }}
                      aria-label={`View ${label.toLowerCase()} picture ${index + 1} larger`}
                      className="cursor-zoom-in"
                    >
                      <img
                        src={url}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="border-border bg-surface size-14 rounded-md border object-contain"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>,
            document.body,
          )
        : null}
      {large ? (
        <PictureDialog
          title={`${label} picture`}
          url={large}
          onClose={() => setLarge(null)}
        />
      ) : null}
    </span>
  )
}
