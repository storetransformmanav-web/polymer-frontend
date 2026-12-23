import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { usePrivacyMode } from '../../hooks/usePrivacyMode.ts'
import { EyeIcon, EyeOffIcon } from './icons.tsx'

interface SensitiveProps {
  /** What is hidden, for the button's name: "Show NI number". */
  label: string
  children: ReactNode
}

const TOGGLE =
  'text-text-muted hover:text-accent inline-flex shrink-0 cursor-pointer items-center gap-1 border-none bg-transparent p-0 align-middle'

function Masked({ label, children }: SensitiveProps) {
  const [shown, setShown] = useState(false)
  // A revealed value is masked again when the tab is hidden or the window is minimised.
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === 'hidden') setShown(false)
    }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [])
  const toggle = (event: MouseEvent) => {
    event.stopPropagation() // don't also open the row
    setShown((value) => !value)
  }
  const name = `${shown ? 'Hide' : 'Show'} ${label}`

  if (!shown) {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={name}
        title={name}
        className={TOGGLE}
      >
        <span aria-hidden="true" className="tracking-widest">
          ••••••
        </span>
        <EyeIcon width={14} height={14} />
      </button>
    )
  }
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 align-middle">
      <span className="min-w-0">{children}</span>
      <button
        type="button"
        onClick={toggle}
        aria-label={name}
        title={name}
        className={TOGGLE}
      >
        <EyeOffIcon width={14} height={14} />
      </button>
    </span>
  )
}

/** Keyed by the address, so what was revealed for one person is masked again for the next. */
function MaskedHere(props: SensitiveProps) {
  const { pathname } = useLocation()
  return <Masked key={pathname} {...props} />
}

/**
 * A pay or personal value. With privacy mode off it is drawn as it is; with it on, only dots until
 * the person presses them. It hides what is on the screen — it is not access control.
 */
export function Sensitive(props: SensitiveProps) {
  const { privacyMode } = usePrivacyMode()
  return privacyMode ? <MaskedHere {...props} /> : <>{props.children}</>
}
