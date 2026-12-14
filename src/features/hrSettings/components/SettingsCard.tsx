import type { ReactNode } from 'react'

/** The settings page's card: sage border and rounded corners (as in its design). */
export const CARD = 'bg-bg border-border-strong min-w-0 rounded-[14px] border'

export const CARD_TITLE = 'text-text m-0 text-[15px] font-bold'

export const MUTED = 'text-hr-muted text-[12px]'

export const CHIP =
  'border-border-strong bg-bg text-hr-accent shrink-0 rounded-full border px-[9px] py-[3px] text-[11px] font-semibold whitespace-nowrap'

export function Tile({
  label,
  children,
  icon,
}: {
  label: string
  children: ReactNode
  /** A small icon at the tile's left (the role cards' daily and weekly hours). */
  icon?: ReactNode
}) {
  return (
    <div className="bg-hr-soft flex min-w-0 items-center gap-2 rounded-[10px] px-[11px] py-[9px]">
      {icon && (
        // Left out of a narrow card, so its figure keeps one line.
        <span aria-hidden="true" className="text-hr-muted hidden shrink-0 @[16rem]:block">
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <span className={`${MUTED} block`}>{label}</span>
        {children}
      </div>
    </div>
  )
}

/** A tile's headline figure. */
export function TileValue({ children }: { children: ReactNode }) {
  return (
    <strong className="text-text block text-[17px] font-bold whitespace-nowrap">
      {children}
    </strong>
  )
}

/** The round-cornered icon tile at the left of a card's heading (leave types, holidays). */
export function HeadingTile({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="bg-hr-soft text-hr-accent border-border-strong flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border"
    >
      {children}
    </span>
  )
}

/** The solid green button of a settings card ("Add leave type", "Add holiday"). */
export const ADD_BUTTON =
  'bg-hr-accent text-accent-contrast focus-visible:outline-accent inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border-none px-3.5 text-[13px] font-semibold transition-opacity hover:opacity-90 focus-visible:outline-2'
