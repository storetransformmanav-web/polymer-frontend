import { useContext, useEffect } from 'react'
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom'
import { ConfirmCancelDialog } from './ConfirmCancelDialog.tsx'

interface GuardProps {
  /** True while something typed would be lost. */
  when: boolean
  /** What would be lost, e.g. "your unsaved profile changes". */
  lose: string
  /** Addresses starting with this keep the changes, so going there is not asked about. */
  within: string
}

/**
 * Asks before unsaved changes are lost: a reload or closing the tab (the browser's own
 * question), and leaving for another page of the app.
 */
export function UnsavedChangesGuard(props: GuardProps) {
  const { when } = props
  // Blocking a page change needs the app's data router (a bare test router has none).
  const canBlock = useContext(UNSAFE_DataRouterContext) !== null

  useEffect(() => {
    if (!when) return undefined
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [when])

  return canBlock ? <PageBlocker {...props} /> : null
}

function PageBlocker({ when, lose, within }: GuardProps) {
  const blocker = useBlocker(
    ({ nextLocation }) =>
      when &&
      !nextLocation.pathname.startsWith(within) &&
      // A sign-out must always reach the login page.
      nextLocation.pathname !== '/login',
  )

  if (blocker.state !== 'blocked') return null
  return (
    <ConfirmCancelDialog
      title="Leave without saving?"
      question=""
      detail={`You will lose ${lose}.`}
      keepLabel="Stay on this page"
      confirmLabel="Yes, leave"
      onConfirm={() => blocker.proceed()}
      onKeep={() => blocker.reset()}
    />
  )
}
