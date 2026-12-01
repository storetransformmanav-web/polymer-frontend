import type { ComponentType, ReactNode } from 'react'
import type { IconProps } from '../../../components/ui/icons.tsx'

/** The settings page's card: a soft border, rounded corners and a faint lift (as in its design). */
export const CARD = 'bg-bg border-border min-w-0 rounded-[16px] border shadow-sm'

export const CARD_TITLE = 'text-text m-0 text-[18px] leading-snug font-bold'

export const MUTED = 'text-hr-muted text-[12px]'

export const CHIP =
  'border-border bg-accent-tint text-text shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium whitespace-nowrap'

/** The solid "Add …" button. */
export const ADD_BUTTON =
  'bg-hr-accent text-accent-contrast focus-visible:outline-accent inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border-none px-4 text-[13px] font-bold shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-2'

export const PLAIN_BUTTON =
  'border-border-strong bg-bg text-text hover:border-accent focus-visible:outline-accent inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg border px-3.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 disabled:pointer-events-none disabled:opacity-50'

/** The round, soft-green icon beside a heading. */
export function IconBubble({
  icon: Icon,
  size = 'md',
}: {
  icon: ComponentType<IconProps>
  size?: 'md' | 'lg'
}) {
  const large = size === 'lg'
  return (
    <span
      aria-hidden="true"
      className={`bg-accent-tint text-hr-accent flex shrink-0 items-center justify-center rounded-full ${large ? 'h-14 w-14' : 'h-12 w-12'}`}
    >
      <Icon width={large ? 28 : 24} height={large ? 28 : 24} />
    </span>
  )
}

/** A card's heading row: the icon, the title and its line, and whatever sits at the right. */
export function CardHeader({
  icon,
  title,
  note,
  children,
}: {
  icon: ComponentType<IconProps>
  title: string
  note?: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <IconBubble icon={icon} />
      <div className="min-w-0 flex-1">
        <h2 className={CARD_TITLE}>{title}</h2>
        {note && <p className={`${MUTED} m-0`}>{note}</p>}
      </div>
      {children}
    </div>
  )
}
