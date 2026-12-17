import type { ReactNode } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { AlertTriangleIcon, LockIcon } from '../../../components/ui/icons.tsx'
import { Switch } from '../../../components/ui/Switch.tsx'
import type { EmailTemplateSummary } from '../../../lib/api/emailTemplates.ts'
import { CARD, PILL, PRIMARY_BUTTON, BUTTON } from './styles.ts'

export function NotReady({ message }: { message?: string }) {
  return (
    <div
      role="status"
      className="bg-warning-bg text-warning flex items-center gap-2 rounded-lg px-4 py-2.5"
    >
      <AlertTriangleIcon width={16} height={16} className="shrink-0" />
      <span>
        <strong>Run db/email_templates.sql first.</strong>{' '}
        {message || 'Saving is off until then.'}
      </span>
    </div>
  )
}

export function LoadError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="bg-danger-bg text-danger flex flex-wrap items-center gap-3 rounded-lg px-4 py-3"
    >
      <span>{error}</span>
      <button
        type="button"
        onClick={onRetry}
        className="cursor-pointer border-none bg-transparent p-0 font-semibold text-inherit underline"
      >
        Try again
      </button>
    </div>
  )
}

export function Skeleton({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">{label}</span>
      <div className={`${CARD} h-48 animate-pulse`} />
      <div className={`${CARD} h-48 animate-pulse`} />
    </div>
  )
}

/** The on/off switch; an email that can't be switched off says "Always" instead. */
export function EmailSwitch({
  template,
  disabled,
  onChange,
}: {
  template: EmailTemplateSummary
  disabled: boolean
  onChange: (enabled: boolean) => void
}) {
  if (!template.canSwitchOff) {
    return (
      <span className={PILL} title="This email cannot be switched off">
        <LockIcon width={12} height={12} />
        Always
      </span>
    )
  }
  return (
    <span className="text-text-muted inline-flex items-center gap-2 text-[0.78rem]">
      {template.enabled ? 'On' : 'Off'}
      <Switch
        label={`Send ${template.name}`}
        hideLabel
        checked={template.enabled}
        disabled={disabled}
        onChange={onChange}
      />
    </span>
  )
}

/** The list's Status column: a green switch, locked for an email that can't be switched off. */
export function ListSwitch({
  template,
  disabled,
  onChange,
}: {
  template: EmailTemplateSummary
  disabled: boolean
  onChange: () => void
}) {
  const track = 'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full'
  const knob =
    'bg-bg absolute top-0.5 left-0.5 grid h-4 w-4 place-items-center rounded-full shadow-sm'
  if (!template.canSwitchOff) {
    return (
      <span
        role="img"
        aria-label="Always sent"
        title="This email cannot be switched off"
        className={`${track} bg-border-strong`}
      >
        <span className={`${knob} text-text-muted`}>
          <LockIcon width={10} height={10} />
        </span>
      </span>
    )
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={template.enabled}
      aria-label={`Send ${template.name}`}
      title={template.enabled ? 'On' : 'Off'}
      disabled={disabled}
      onClick={onChange}
      className={`${track} focus-visible:outline-accent cursor-pointer border-none p-0 transition-colors focus-visible:outline-2 disabled:pointer-events-none disabled:opacity-50 ${
        template.enabled ? 'bg-accent' : 'bg-border-strong'
      }`}
    >
      <span
        aria-hidden="true"
        className={`${knob} transition-transform ${template.enabled ? 'translate-x-4' : ''}`}
      />
    </button>
  )
}

/** Asked before anything is changed; a refusal stays here with the backend's message. */
export function ConfirmEmailDialog({
  title,
  confirmLabel,
  busy,
  error,
  onConfirm,
  onClose,
  children,
}: {
  title: string
  confirmLabel: string
  busy: boolean
  error: string | null
  onConfirm: () => void
  onClose: () => void
  children: ReactNode
}) {
  return (
    <Dialog
      title={title}
      onClose={onClose}
      closeDisabled={busy}
      footer={
        <>
          <button
            type="button"
            data-autofocus
            disabled={busy}
            onClick={onClose}
            className={BUTTON}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={PRIMARY_BUTTON}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </>
      }
    >
      <p>{children}</p>
      {error && (
        <p role="alert" className="bg-danger-bg text-danger rounded-lg px-3 py-2">
          {error}
        </p>
      )}
    </Dialog>
  )
}
