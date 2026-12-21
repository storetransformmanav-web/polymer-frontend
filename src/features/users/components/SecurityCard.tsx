import type { ComponentType, ReactNode } from 'react'
import type { IconProps } from '../../../components/ui/icons.tsx'

interface SecurityCardProps {
  title: string
  icon: ComponentType<IconProps>
  /** A small count beside the title. */
  count?: number
  /** Buttons at the right of the header (pencil, ✓ Save, ✕ Discard). */
  actions?: ReactNode
  /** The card takes the whole height it is given and its body can scroll inside it. */
  fill?: boolean
  children: ReactNode
}

/**
 * A card of the user page's Security & Access tab: a white card with a subtle border and shadow, a
 * light sage header (icon, title, count, buttons) and a compact body. It does not fold.
 */
export function SecurityCard({
  title,
  icon: Icon,
  count,
  actions,
  fill = false,
  children,
}: SecurityCardProps) {
  return (
    <section
      aria-label={title}
      className={`border-border-strong bg-bg flex min-w-0 flex-col overflow-hidden rounded-lg border shadow-[0_1px_3px_rgb(0_0_0/0.06)] ${
        fill ? 'h-full min-h-0' : ''
      }`}
    >
      <header className="bg-accent-tint/60 border-border-strong flex min-h-12 shrink-0 items-center gap-2.5 border-b px-4 py-2">
        <Icon width={18} height={18} className="text-accent shrink-0" />
        <h3 className="text-text m-0 text-[0.95rem] font-semibold">{title}</h3>
        {count !== undefined && (
          <span className="bg-accent-tint text-accent rounded-full px-2 py-0.5 text-[0.7rem] font-bold">
            {count}
          </span>
        )}
        {actions && (
          <div className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</div>
        )}
      </header>
      <div className={`px-4 py-3 ${fill ? 'flex min-h-0 flex-1 flex-col' : ''}`}>
        {children}
      </div>
    </section>
  )
}
