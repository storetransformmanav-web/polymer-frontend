import { Dialog } from '../../components/ui/Dialog.tsx'
import type { SessionWarning } from '../../hooks/useSessionGuard.ts'

const BUTTON =
  'inline-flex h-10 cursor-pointer items-center justify-center rounded-lg border px-4 text-[0.85rem] font-semibold transition-colors'

interface SessionWarningDialogProps {
  warning: SessionWarning
  onStay: () => void
  onDismiss: () => void
  onSignOut: () => void
}

/** Shown shortly before a sign-out, so nothing half-typed is lost without notice. */
export function SessionWarningDialog({
  warning,
  onStay,
  onDismiss,
  onSignOut,
}: SessionWarningDialogProps) {
  const idle = warning.kind === 'idle'
  const time = new Date(warning.endsAt).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const close = idle ? onStay : onDismiss

  return (
    <Dialog
      title={idle ? 'Are you still there?' : 'Your session is ending'}
      onClose={close}
      footer={
        <>
          <button
            type="button"
            onClick={onSignOut}
            className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
          >
            Sign out now
          </button>
          <button
            type="button"
            data-autofocus
            onClick={close}
            className={`${BUTTON} bg-accent text-accent-contrast border-transparent hover:opacity-90`}
          >
            {idle ? 'Stay signed in' : 'OK'}
          </button>
        </>
      }
    >
      <p>
        {idle
          ? `You will be signed out at ${time} because nothing has been done for a while.`
          : `You will be signed out at ${time}. Save your work, then sign in again.`}
      </p>
    </Dialog>
  )
}
