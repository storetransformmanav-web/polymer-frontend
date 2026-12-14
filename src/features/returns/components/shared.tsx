import { useId, type ReactNode } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  ArrowLeftIcon,
  InfoIcon,
  MinusIcon,
  PlusIcon,
  SpinnerIcon,
} from '../../../components/ui/icons.tsx'
import type { LiveCalculation } from '../hooks/useReturnQueries.ts'
import { money, type PillTone } from '../utils/format.ts'

const BUTTON =
  'inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'
export const PRIMARY = `${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent shadow-sm`
export const SECONDARY = `${BUTTON} border-border bg-bg text-text hover:border-accent`
export const DANGER = `${BUTTON} border-danger text-danger bg-bg hover:bg-danger-bg`

export const INPUT =
  'border-border bg-bg text-text focus:border-accent focus:outline-accent-tint placeholder:text-text-muted/70 h-9 w-full min-w-0 rounded-lg border px-3 text-[0.84rem] font-medium transition-colors outline-none focus:outline-2 aria-[invalid=true]:border-danger disabled:opacity-60'

export const TH =
  'bg-accent-tint text-text-muted px-3 py-2.5 text-left text-[0.72rem] font-semibold tracking-[0.06em] whitespace-nowrap uppercase'
export const TD = 'px-3 py-3 align-top text-[0.86rem]'
export const ROW = 'border-border border-t'

export const CARD = 'border-border bg-bg flex min-w-0 flex-col rounded-[10px] border'
export const CARD_HEAD =
  'border-border flex flex-wrap items-center gap-x-2.5 gap-y-2 border-b px-4 py-3'
export const CARD_BODY = 'flex flex-col gap-2.5 px-4 py-3.5'

/** The design's small blue tag on a figure or a list Shopify fills in. */
export function FromShopify() {
  return (
    <span className="bg-info-bg text-info rounded px-1.5 py-px text-[0.68rem] font-semibold tracking-normal whitespace-nowrap normal-case">
      from Shopify
    </span>
  )
}

const PILL_TONES: Record<PillTone, string> = {
  default: 'bg-accent-tint text-accent',
  success: 'bg-accent-tint text-accent',
  warning: 'bg-warning-bg text-warning',
  danger: 'bg-danger-bg text-danger',
  neutral: 'bg-surface text-text-muted',
  info: 'bg-info-bg text-info',
  violet: 'bg-violet-bg text-violet',
}

/** The design's status pill: a soft box, small spaced capitals. */
export function Pill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return (
    <span
      className={`inline-block rounded-md px-2.5 py-0.5 text-[0.7rem] font-semibold tracking-[0.04em] whitespace-nowrap uppercase ${PILL_TONES[tone]}`}
    >
      {children}
    </span>
  )
}

/** A white card with its heading above a thin rule. */
export function Panel({
  title,
  badge,
  aside,
  children,
}: {
  title: string
  /** Something small beside the heading (the "from Shopify" tag). */
  badge?: ReactNode
  /** At the heading's right. */
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-label={title} className={CARD}>
      <div className={CARD_HEAD}>
        <h3 className="m-0 text-[1.1rem] leading-snug font-bold break-words">{title}</h3>
        {badge}
        {aside && <div className="ml-auto">{aside}</div>}
      </div>
      <div className={CARD_BODY}>{children}</div>
    </section>
  )
}

/**
 * The design's two columns: the work on the left, Shopify's figures on the right, stacked when
 * there isn't room. It follows the width it is given (not the window's), because of the sidebar.
 * A window must not be drawn inside it: a query container would trap a fixed element.
 */
export function Columns({ children }: { children: ReactNode }) {
  return (
    <div className="@container">
      <div className="grid gap-3.5 @3xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        {children}
      </div>
    </div>
  )
}

/** "Back to returns", above a screen that has no Cancel button of its own. */
export function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-accent inline-flex cursor-pointer items-center gap-1.5 self-start border-none bg-transparent p-0 text-[0.82rem] font-semibold hover:underline"
    >
      <ArrowLeftIcon width={14} height={14} />
      Back to returns
    </button>
  )
}

/** The less-used choices, closed to begin with, so a screen reads like the design. */
export function MoreOptions({ children }: { children: ReactNode }) {
  return (
    <details className="border-border border-t pt-2">
      <summary className="text-accent cursor-pointer text-[0.8rem] font-semibold">
        More options
      </summary>
      <div className="flex flex-col gap-2.5 pt-2.5">{children}</div>
    </details>
  )
}

/** A table in its own bordered box; it scrolls sideways on a narrow screen. */
export function ScrollTable({ children }: { children: ReactNode }) {
  return (
    <div className="border-border relative overflow-x-auto rounded-[10px] border">
      <table className="w-full border-collapse">{children}</table>
    </div>
  )
}

/** A line's name, with its variant and SKU in small grey under it. */
export function ItemName({
  title,
  variant,
  sku,
  extra,
}: {
  title: string
  variant: string | null | undefined
  sku: string | null | undefined
  extra?: ReactNode
}) {
  const under = [variant, sku].filter(Boolean).join(' · ')
  return (
    <div className="flex min-w-36 flex-col">
      <span className="break-words">{title}</span>
      {under && <span className="text-text-muted text-[0.78rem]">{under}</span>}
      {extra}
    </div>
  )
}

/** − number + , held between 0 and `max`. */
export function QuantityStepper({
  label,
  value,
  max,
  onChange,
}: {
  /** What is being counted, for the buttons' names ("Black Mailing Bags"). */
  label: string
  value: number
  max: number
  onChange: (value: number) => void
}) {
  const step =
    'bg-surface text-text hover:text-accent inline-flex h-8 w-8 cursor-pointer items-center justify-center border-none transition-colors disabled:pointer-events-none disabled:opacity-40'
  return (
    <span className="border-border bg-bg inline-flex items-center overflow-hidden rounded-lg border">
      <button
        type="button"
        aria-label={`One less: ${label}`}
        disabled={value <= 0}
        onClick={() => onChange(Math.max(0, value - 1))}
        className={step}
      >
        <MinusIcon width={13} height={13} />
      </button>
      <output
        aria-label={`Quantity: ${label}`}
        className="min-w-9 text-center text-[0.82rem] font-bold tabular-nums"
      >
        {value}
      </output>
      <button
        type="button"
        aria-label={`One more: ${label}`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className={step}
      >
        <PlusIcon width={13} height={13} />
      </button>
    </span>
  )
}

/** A labelled box with its problem under it. */
export function TextField({
  label,
  value,
  onChange,
  placeholder,
  problem,
  inputMode,
  maxLength = 200,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  problem?: string | null
  inputMode?: 'decimal' | 'url' | 'text'
  maxLength?: number
}) {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-text text-[0.74rem] font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode={inputMode}
        maxLength={maxLength}
        value={value}
        placeholder={placeholder}
        aria-invalid={problem ? true : undefined}
        aria-describedby={problem ? `${id}-problem` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={INPUT}
      />
      {problem && (
        <p id={`${id}-problem`} role="alert" className="text-danger m-0 text-[0.74rem]">
          {problem}
        </p>
      )}
    </div>
  )
}

/** One line of a summary: the name on the left, the money on the right. */
export function SumRow({
  label,
  value,
  total = false,
}: {
  label: string
  value: string
  total?: boolean
}) {
  return (
    <div
      className={`flex justify-between gap-3 tabular-nums ${
        total ? 'border-border border-t pt-2 text-[1.05rem] font-bold' : 'text-[0.9rem]'
      }`}
    >
      <dt>{label}</dt>
      <dd className="m-0">{value}</dd>
    </div>
  )
}

/**
 * Shopify's figures, exactly as they came — nothing is added up here. While they are being asked
 * again the old ones fade, so they are never read as the new answer.
 */
export function Figures({
  calculation,
  totalLabel,
  currency,
  empty,
  zeros,
}: {
  calculation: LiveCalculation
  totalLabel: string
  currency: string | null
  /** Said while there is nothing to ask Shopify about. */
  empty: string
  /**
   * While **nothing is chosen**: these lines and the total at zero, as the design draws the empty
   * summary. Leave it out once something is chosen.
   */
  zeros?: { label: string; deduction?: boolean }[]
}) {
  const { figures, isCurrent, isLoading, error } = calculation
  if (error) {
    return (
      <div className="flex flex-col items-start gap-2">
        <FormMessage tone="error">{error}</FormMessage>
        <button type="button" onClick={calculation.retry} className={SECONDARY}>
          Try again
        </button>
      </div>
    )
  }
  if (!figures) {
    if (zeros && !isLoading) {
      return (
        <dl className="m-0 flex flex-col gap-2">
          {zeros.map((row) => (
            <SumRow
              key={row.label}
              label={row.label}
              value={`${row.deduction ? '−' : ''}${money(0, currency)}`}
            />
          ))}
          <SumRow total label={totalLabel} value={money(0, currency)} />
        </dl>
      )
    }
    return (
      <p role="status" className="text-text-muted m-0 text-[0.84rem]">
        {isLoading ? 'Asking Shopify for the figures…' : empty}
      </p>
    )
  }
  const unit = figures.currency ?? currency
  return (
    <div className="flex flex-col gap-2" aria-busy={!isCurrent}>
      <dl
        className={`m-0 flex flex-col gap-2 transition-opacity ${isCurrent ? '' : 'opacity-50'}`}
      >
        {figures.rows.map((row) => (
          <SumRow
            key={row.key}
            label={row.label}
            value={`${row.deduction ? '−' : ''}${money(row.value, unit)}`}
          />
        ))}
        {figures.total !== null && (
          <SumRow total label={totalLabel} value={money(figures.total, unit)} />
        )}
        {figures.maximum !== null && (
          <SumRow label="Most refundable" value={money(figures.maximum, unit)} />
        )}
      </dl>
      {!isCurrent && (
        <p role="status" className="text-text-muted m-0 text-[0.74rem]">
          Updating Shopify’s figures…
        </p>
      )}
      {figures.warnings.map((warning) => (
        <FormMessage key={warning} tone="info">
          {warning}
        </FormMessage>
      ))}
    </div>
  )
}

/**
 * The question before a change: Cancel is focused, nothing is sent until the other button, the
 * window can't be closed while the request runs, and a refusal stays in it.
 */
export function ActionDialog({
  title,
  confirmLabel,
  busyLabel,
  busy,
  blocked = false,
  danger = false,
  error,
  onConfirm,
  onClose,
  children,
}: {
  title: string
  confirmLabel: string
  busyLabel: string
  busy: boolean
  /** The confirm button is off (a problem in the form, or the outcome is unknown). */
  blocked?: boolean
  danger?: boolean
  error: string | null
  onConfirm: () => void
  onClose: () => void
  children: ReactNode
}) {
  return (
    <Dialog
      title={title}
      role="alertdialog"
      wide
      onClose={() => !busy && onClose()}
      closeDisabled={busy}
      icon={
        <span
          aria-hidden="true"
          className="bg-accent-tint text-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
        >
          <InfoIcon width={20} height={20} />
        </span>
      }
      footer={
        <>
          <button
            type="button"
            data-autofocus
            disabled={busy}
            onClick={onClose}
            className={SECONDARY}
          >
            {error ? 'Close' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={busy || blocked}
            onClick={onConfirm}
            className={danger ? DANGER : PRIMARY}
          >
            {busy && <SpinnerIcon width={14} height={14} className="animate-spin" />}
            {busy ? busyLabel : confirmLabel}
          </button>
        </>
      }
    >
      {children}
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>
  )
}
