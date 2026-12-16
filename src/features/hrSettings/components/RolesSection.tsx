import { useCallback, useEffect, useRef, useState } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  ChevronRightIcon,
  LayersIcon,
  PlusIcon,
  TimerIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import type { HrRoleSettings } from '../../../lib/api/endpoints.ts'
import { RoleCard } from './RoleCard.tsx'
import { ADD_BUTTON, CARD, CARD_TITLE, HeadingTile, MUTED } from './SettingsCard.tsx'

const ARROW =
  'border-border-strong bg-bg text-text hover:border-accent flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors disabled:cursor-default disabled:opacity-40 disabled:hover:border-border-strong'
const STAT =
  'border-border-strong bg-bg text-text inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[14px] font-semibold whitespace-nowrap'

/**
 * "Roles & Work Schedule": one card holding every role's card in a row. The head says how many roles
 * and people there are (counted from the answer) and has arrows that scroll the row by a card when
 * the roles don't all fit. For administrators it also has **Add Role**; the roles' own buttons
 * (edit, permissions, delete) are in each card's foot.
 */
export function RolesSection({
  roles,
  isAdmin,
  message,
  onAddRole,
  onMessage,
}: {
  roles: HrRoleSettings[]
  isAdmin: boolean
  /** The backend's message after a role was added, deleted or its permissions saved. */
  message: string | null
  onAddRole: () => void
  onMessage: (message: string) => void
}) {
  const row = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })
  const people = roles.reduce((sum, role) => sum + (role.employees ?? 0), 0)

  const measure = useCallback(() => {
    const el = row.current
    if (!el) return
    setEdges({
      start: el.scrollLeft <= 1,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
    })
  }, [])

  useEffect(() => {
    measure()
    const el = row.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [measure, roles.length])

  const step = (direction: 1 | -1) => {
    const el = row.current
    if (!el) return
    const card = el.firstElementChild as HTMLElement | null
    const width = (card?.offsetWidth ?? 248) + 12
    el.scrollBy({ left: direction * width, behavior: 'smooth' })
  }

  return (
    <section
      aria-label="Roles and work schedule"
      className={`${CARD} flex flex-col gap-3 p-4`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
          <HeadingTile>
            <LayersIcon width={22} height={22} />
          </HeadingTile>
          <div className="min-w-0">
            <h2 className={`${CARD_TITLE} text-[18px]`}>Roles &amp; Work Schedule</h2>
            <p className={`${MUTED} m-0 text-[13px]`}>
              Working days, shift, and hours by role
            </p>
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className={STAT}>
            <UsersIcon width={17} height={17} className="text-hr-accent" />
            {roles.length} {roles.length === 1 ? 'Role' : 'Roles'}
          </span>
          <span className={STAT}>
            <TimerIcon width={17} height={17} className="text-hr-accent" />
            {people} {people === 1 ? 'Employee' : 'Employees'}
          </span>
          {isAdmin && (
            <button type="button" onClick={onAddRole} className={ADD_BUTTON}>
              <PlusIcon width={14} height={14} />
              Add Role
            </button>
          )}
          <button
            type="button"
            aria-label="Previous roles"
            title="Previous"
            disabled={edges.start}
            onClick={() => step(-1)}
            className={ARROW}
          >
            <ChevronRightIcon width={18} height={18} className="rotate-180" />
          </button>
          <button
            type="button"
            aria-label="Next roles"
            title="Next"
            disabled={edges.end}
            onClick={() => step(1)}
            className={ARROW}
          >
            <ChevronRightIcon width={18} height={18} />
          </button>
        </div>
      </div>

      {message && <FormMessage tone="success">{message}</FormMessage>}

      {roles.length === 0 ? (
        <p className={`${MUTED} m-0 px-4 py-8 text-center`}>No roles to show.</p>
      ) : (
        <div
          ref={row}
          onScroll={measure}
          className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-1"
        >
          {roles.map((role) => (
            <RoleCard
              key={role.role}
              role={role}
              onDeleted={isAdmin ? onMessage : undefined}
              onPermissionsSaved={isAdmin ? onMessage : undefined}
            />
          ))}
        </div>
      )}
    </section>
  )
}
