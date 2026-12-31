import { ChangeLine } from './ChangeLine.tsx'
import { ImageStrip } from './ChangedImages.tsx'
import { Highlight } from '../../../components/ui/Highlight.tsx'
import { Fragment, useState, type ReactNode } from 'react'
import { ActivityDetailsPanel } from './ActivityDetailsPanel.tsx'
import {
  AlertTriangleIcon,
  ChevronDownIcon,
  SearchIcon,
} from '../../../components/ui/icons.tsx'
import { ROW_ACTION, ROW_ACTION_ICON } from '../../../components/ui/rowActions.ts'
import { useMediaQuery } from '../../../hooks/useMediaQuery.ts'
import type { ActivityItem } from '../../../lib/api/endpoints.ts'
import { formatDateTimeAmPm, formatTimestamp, initials } from '../../../lib/format.ts'
import {
  actionLabel,
  changedImages,
  readableSummary,
  actorName,
} from '../utils/format.ts'

const TH_BASE =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3.5 py-3 text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase backdrop-blur'
const TH = `${TH_BASE} text-left`
const TH_CENTER = `${TH_BASE} text-center`
// No alignment in the cell base: cells are left-aligned by default, and a
// `text-left` here would fight any `text-center`/`text-right` added later.
const TD = 'px-3.5 py-2.5 whitespace-nowrap'
// Wider-screen-only column, so the table never needs sideways scrolling on laptops.
const FROM_2XL = 'hidden 2xl:table-cell'
const SKELETON_ROWS = 8

interface ActivityListProps {
  items: ActivityItem[]
  isPending: boolean
  error: string | null
  hasFilters: boolean
  /** Rows belong to the previous query while the new one loads. */
  isStale: boolean
  onRetry: () => void
  onClearFilters: () => void
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[0.75rem] font-bold"
    >
      {initials(name) || '?'}
    </span>
  )
}

/** The "What changed" column: up to two changes as label / old → new, "+N more" for the rest. */
function ChangeCell({
  lines,
  changes,
  interactive = true,
}: {
  lines: string[] | null | undefined
  changes?: unknown
  interactive?: boolean
}) {
  const images = changedImages(changes)
  const pictureUrls = [...images.added, ...images.removed]
  // A sentence that only repeats picture addresses is replaced by the small pictures.
  const all = (lines ?? []).filter(
    (line) => line.trim() !== '' && !pictureUrls.some((url) => line.includes(url)),
  )
  if (all.length === 0 && pictureUrls.length === 0)
    return <span className="text-text-muted">—</span>
  const shown = all.slice(0, 2)
  return (
    <span className="flex w-72 flex-col gap-1.5 whitespace-normal 2xl:w-80">
      {shown.map((line, index) => (
        <ChangeLine key={index} line={line} />
      ))}
      {all.length > shown.length && (
        <span
          className="text-text-muted text-[0.72rem] font-semibold"
          title={all.join('\n')}
        >
          +{all.length - shown.length} more
        </span>
      )}
      <ImageStrip
        label="Added"
        urls={images.added}
        tone="text-success"
        interactive={interactive}
      />
      <ImageStrip
        label="Removed"
        urls={images.removed}
        tone="text-danger"
        interactive={interactive}
      />
    </span>
  )
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-14 text-center text-[0.9rem]">
      {children}
    </div>
  )
}

const MESSAGE_BUTTON =
  'border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors'

/**
 * The results area: a sticky-header table from `md` up, stacked cards below
 * it. Handles the loading skeleton, error and empty states itself so the
 * page only passes data in. Everything from the API is shown as text.
 */
export function ActivityList({
  items,
  isPending,
  error,
  hasFilters,
  isStale,
  onRetry,
  onClearFilters,
}: ActivityListProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)')
  // One row is open at a time (an accordion): its details sit right under it.
  const [openId, setOpenId] = useState<number | null>(null)
  const toggle = (id: number) => setOpenId((now) => (now === id ? null : id))

  if (error) {
    return (
      <Message>
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="text-text font-semibold">Couldn&apos;t load activity</p>
          <p>{error}</p>
        </div>
        <button type="button" className={MESSAGE_BUTTON} onClick={onRetry}>
          Try again
        </button>
      </Message>
    )
  }

  if (!isPending && items.length === 0) {
    return (
      <Message>
        <SearchIcon width={28} height={28} />
        <div>
          <p className="text-text font-semibold">No activity found</p>
          <p>
            {hasFilters
              ? 'Nothing matches the current search and filters.'
              : 'Nothing has been recorded yet.'}
          </p>
        </div>
        {hasFilters && (
          <button type="button" className={MESSAGE_BUTTON} onClick={onClearFilters}>
            Clear all filters
          </button>
        )}
      </Message>
    )
  }

  const dim = isStale ? 'opacity-60' : ''

  if (!isDesktop) {
    return (
      <ul
        aria-busy={isPending || isStale}
        className={`flex flex-col gap-2.5 p-3 transition-opacity duration-150 ${dim}`}
      >
        {isPending && (
          <li role="status" className="sr-only">
            Loading activity…
          </li>
        )}
        {isPending
          ? Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <li
                key={index}
                aria-hidden="true"
                className="border-border bg-surface h-24 animate-pulse rounded-xl border"
              />
            ))
          : items.map((item) => {
              const name = actorName(item.user)
              return (
                <li key={item.id}>
                  <div
                    className={`border-border bg-bg overflow-hidden rounded-xl border transition-colors ${
                      openId === item.id ? 'border-accent' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggle(item.id)}
                      aria-expanded={openId === item.id}
                      aria-controls={`activity-details-${item.id}`}
                      aria-label={`${openId === item.id ? 'Hide' : 'Show'} details of activity ${item.id}`}
                      className="hover:bg-accent-tint/30 flex w-full cursor-pointer items-start gap-3 border-none bg-transparent p-3 text-left"
                    >
                      <Avatar name={name} />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="line-clamp-2 text-[0.88rem] font-semibold">
                          <Highlight text={readableSummary(item.summary, item.action)} />
                        </span>
                        <ChangeCell
                          lines={item.change_lines}
                          changes={item.changes}
                          interactive={false}
                        />
                        <span className="text-text-muted truncate text-[0.78rem]">
                          {name} · {formatTimestamp(item.time)}
                        </span>
                      </span>
                      <ChevronDownIcon
                        width={16}
                        height={16}
                        className={`text-text-muted mt-1 shrink-0 transition-transform ${
                          openId === item.id ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {openId === item.id && (
                      <ActivityDetailsPanel
                        item={item}
                        id={`activity-details-${item.id}`}
                      />
                    )}
                  </div>
                </li>
              )
            })}
      </ul>
    )
  }

  return (
    <div
      aria-busy={isPending || isStale}
      className="relative max-h-[min(68svh,760px)] overflow-auto lg:max-h-none lg:min-h-0 lg:flex-1"
    >
      <table
        className={`w-full min-w-[960px] border-collapse text-[0.85rem] transition-opacity duration-150 ${dim}`}
      >
        <thead>
          <tr>
            <th className={TH}>Time</th>
            <th className={TH}>User</th>
            <th className={TH}>Action</th>
            <th className={`${TH} w-full min-w-48`}>Summary</th>
            <th className={TH}>What changed</th>
            <th className={`${TH} ${FROM_2XL}`}>Device</th>
            <th className={TH_CENTER}>Details</th>
          </tr>
        </thead>
        <tbody>
          {isPending && (
            <tr className="sr-only">
              <td role="status">Loading activity…</td>
            </tr>
          )}
          {isPending
            ? Array.from({ length: SKELETON_ROWS }, (_, row) => (
                <tr key={row} aria-hidden="true" className="border-border border-b">
                  {Array.from({ length: 6 }, (_, cell) => (
                    <td key={cell} className={TD}>
                      <div className="bg-border/70 h-4 w-full max-w-24 animate-pulse rounded" />
                    </td>
                  ))}
                </tr>
              ))
            : items.map((item) => {
                const name = actorName(item.user)
                const open = openId === item.id
                return (
                  <Fragment key={item.id}>
                    <tr
                      className={`border-border border-b transition-colors ${
                        open
                          ? 'bg-accent-tint/50'
                          : 'even:bg-surface hover:bg-accent-tint/60'
                      }`}
                    >
                      <td className={TD}>{formatDateTimeAmPm(item.time)}</td>
                      <td className={TD}>
                        <span className="flex items-center gap-3">
                          <Avatar name={name} />
                          <span className="flex min-w-0 flex-col">
                            <span
                              className="max-w-40 truncate font-semibold"
                              title={name}
                            >
                              {name}
                            </span>
                            {item.user?.role && (
                              <span className="text-text-muted text-[0.78rem]">
                                {item.user.role}
                              </span>
                            )}
                          </span>
                        </span>
                      </td>
                      <td className={TD}>
                        <span className="font-medium" title={item.action}>
                          {actionLabel(item.action)}
                        </span>
                      </td>
                      <td className={`${TD} w-full max-w-0 min-w-48`}>
                        <span
                          className="block truncate"
                          title={readableSummary(item.summary, item.action)}
                        >
                          <Highlight text={readableSummary(item.summary, item.action)} />
                        </span>
                      </td>
                      <td className={TD}>
                        <ChangeCell lines={item.change_lines} changes={item.changes} />
                      </td>
                      <td className={`${TD} ${FROM_2XL}`}>
                        <span className="flex min-w-0 flex-col">
                          <span className="max-w-44 truncate" title={item.device ?? ''}>
                            {item.device || '—'}
                          </span>
                          {item.ip && (
                            <span className="text-text-muted font-mono text-[0.74rem]">
                              {item.ip}
                            </span>
                          )}
                        </span>
                      </td>
                      <td className={`${TD} text-center`}>
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-controls={`activity-details-${item.id}`}
                          aria-label={`${open ? 'Hide' : 'Show'} details of activity ${item.id}`}
                          title={open ? 'Hide details' : 'Show details'}
                          onClick={() => toggle(item.id)}
                          className={ROW_ACTION}
                        >
                          <ChevronDownIcon
                            width={ROW_ACTION_ICON}
                            height={ROW_ACTION_ICON}
                            className={`transition-transform ${open ? 'rotate-180' : ''}`}
                          />
                        </button>
                      </td>
                    </tr>
                    {open && (
                      <tr className="border-border border-b">
                        <td colSpan={7} className="p-0">
                          <ActivityDetailsPanel
                            item={item}
                            id={`activity-details-${item.id}`}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
        </tbody>
      </table>
    </div>
  )
}
