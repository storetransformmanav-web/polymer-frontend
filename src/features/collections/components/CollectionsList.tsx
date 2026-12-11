import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Highlight } from '../../../components/ui/Highlight.tsx'
import {
  AlertTriangleIcon,
  EyeIcon,
  ShopifyIcon,
  LayersIcon,
  TrashIcon,
  ExternalLinkIcon,
} from '../../../components/ui/icons.tsx'
import {
  ROW_ACTION,
  ROW_ACTION_DANGER,
  ROW_ACTION_ICON,
  ROW_ACTIONS,
} from '../../../components/ui/rowActions.ts'
import { ariaSort, SortButton } from '../../../components/ui/SortButton.tsx'
import { useMediaQuery } from '../../../hooks/useMediaQuery.ts'
import type { CollectionListItem } from '../../../lib/api/endpoints.ts'
import type { CollectionFilters } from '../hooks/useCollections.ts'
import { formatDateTime, formatDateTimeAmPm } from '../../../lib/format.ts'
import { firstPersonName as firstName } from '../../../lib/personName.ts'
import { formatUpdatedAt } from '../../../lib/storeTime.ts'
import { CollectionImage, Message, TypeBadge } from './CollectionParts.tsx'
import {
  CONDITIONS_SHOWN,
  conditionLines,
  type ConditionLine,
} from '../utils/conditions.ts'
import { collectionTableMinWidthRem, type CollectionColumnDef } from '../utils/columns.ts'
import {
  shopifyAdminCollectionUrl,
  storefrontCollectionUrl,
} from '../utils/shopifyUrl.ts'
import { count, MESSAGE_BUTTON } from '../utils/ui.ts'

// No alignment in the base classes: each column sets its own, header and cells alike.
const TH_BASE =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-2.5 align-middle text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase backdrop-blur'
const TH_LEFT = `${TH_BASE} text-left`
const TH_CENTER = `${TH_BASE} text-center`
const TD = 'px-3 py-1.5 align-middle whitespace-nowrap'
const TD_CENTER = `${TD} text-center`
const SKELETON_ROWS = 8

interface CollectionsListProps {
  items: CollectionListItem[]
  isPending: boolean
  error: string | null
  hasFilters: boolean
  /** Rows belong to the previous query while the new one loads. */
  isStale: boolean
  /** The columns to draw between Collection and Actions, in order (the Columns menu's choice). */
  columns: CollectionColumnDef[]
  /** The column the list is sorted by and which way (only Collection, Products and Updated sort). */
  sort: CollectionFilters['sort']
  order: CollectionFilters['order']
  /** A sortable header was pressed: sort by that column (the same one again flips the direction). */
  onSort: (sort: CollectionFilters['sort']) => void
  onOpen: (collection: CollectionListItem) => void
  /** Shows a bin beside View that asks to delete the collection (only for those who may manage). */
  onDelete?: (collection: CollectionListItem) => void
  onRetry: () => void
  onClearFilters: () => void
  /** The empty list's own call to action (Add collection). */
  emptyAction?: ReactNode
}

// "16 minutes ago", "Yesterday, 4:30 PM", "Monday, 4:30 PM" or "October 10, 2026" — worked out from
// the current time on every render; the full date and time is the hover text.
const updated = (value: string | null | undefined) =>
  value ? <span title={formatDateTime(value)}>{formatUpdatedAt(value) || '—'}</span> : '—'

const ACTIONS_COLUMN_REM = 7

const asDate = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() && !Number.isNaN(Date.parse(value))
    ? value
    : null

/** A name (or app) cut with "…" when long, its full text as the hover text; a dash when empty. */
function NameCell({ value }: { value: string }) {
  return value ? (
    <span className="block truncate" title={value}>
      {value}
    </span>
  ) : (
    <>—</>
  )
}

/** What one chosen column shows for one collection — each from the list answer's own field. */
function ColumnCell({
  column,
  collection,
}: {
  column: CollectionColumnDef
  collection: CollectionListItem
}) {
  switch (column.id) {
    case 'condition':
      return <ConditionCell collection={collection} />
    case 'products':
      return <span className="font-semibold">{count(collection.products_count)}</span>
    case 'store':
      return <NameCell value={collection.shop?.name ?? ''} />
    case 'created_at': {
      const created = asDate(collection.created_at)
      return created ? <>{formatDateTimeAmPm(created)}</> : <>—</>
    }
    case 'created_by':
      return (
        <NameCell value={firstName(collection.created_by_name, collection.created_by)} />
      )
    case 'updated_at':
      return updated(
        asDate(collection.last_updated_at) ??
          asDate(collection.updated_at) ??
          collection.shopify_updated_at,
      )
    case 'updated_by':
      return (
        <NameCell
          value={firstName(
            collection.last_updated_by_name,
            collection.last_updated_by,
            collection.updated_by_name,
            collection.updated_by,
          )}
        />
      )
  }
}

/** Width of the dropdown, used to keep it on the screen. */
const PANEL_WIDTH = 340

/**
 * The conditions after the first two, as a small dropdown card under the "+ More Conditions" link
 * (like the "+N" of a tag list): drawn on the page body, fixed to the screen, so the table's scroll
 * box never clips it. It closes on an outside click, Escape, or a scroll or resize.
 */
function MoreConditions({
  collection,
  lines,
}: {
  collection: CollectionListItem
  /** Every condition line, in full (a joined tag line names all its tags here). */
  lines: ConditionLine[]
}) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const open = position !== null

  useEffect(() => {
    if (!open) return undefined
    const close = () => setPosition(null)
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (panel.current?.contains(target) || button.current?.contains(target)) return
      close()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close()
        button.current?.focus()
      }
    }
    // A card fixed to the screen would drift from its row, so a scroll or resize closes it.
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function toggle() {
    if (open) {
      setPosition(null)
      return
    }
    const rect = button.current?.getBoundingClientRect()
    if (!rect) return
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - PANEL_WIDTH - 8))
    setPosition({ top: rect.bottom + 6, left })
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={`Show all ${lines.length} ${lines.length === 1 ? 'condition' : 'conditions'} of ${collection.title}`}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={toggle}
        className="text-accent cursor-pointer border-none bg-transparent p-0 text-[0.76rem] font-semibold hover:underline"
      >
        + More Conditions
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            id={panelId}
            role="group"
            aria-label={`More conditions of ${collection.title}`}
            style={{ top: position.top, left: position.left, width: PANEL_WIDTH }}
            className="border-border bg-bg fixed z-50 flex flex-col gap-2 rounded-xl border p-3 text-left whitespace-normal shadow-lg"
          >
            <p className="text-text-muted m-0 text-[0.68rem] font-bold tracking-wide uppercase">
              All conditions ({lines.length})
            </p>
            <ul className="m-0 flex max-h-56 list-none flex-col gap-1.5 overflow-auto p-0">
              {lines.map((condition, index) => (
                <li
                  key={`${condition.full}-${index}`}
                  title={condition.full}
                  className="bg-surface border-border text-text rounded-lg border px-2.5 py-1 text-[0.8rem] [overflow-wrap:anywhere]"
                >
                  {condition.full}
                </li>
              ))}
            </ul>
          </div>,
          document.body,
        )}
    </>
  )
}

/**
 * A collection's conditions as plain readable lines, one under the other — "Tag includes b2b",
 * "Price is greater than £35.00" — the first two, then "+ More Conditions" when it has more, which
 * opens every condition in a small dropdown. Long lines are cut with "…" (the full text is the hover
 * text). A collection with none shows a dash.
 */
function ConditionCell({ collection }: { collection: CollectionListItem }) {
  const conditions = conditionLines(collection)
  if (conditions.length === 0) return <span className="text-text-muted">—</span>
  // The link is there when some conditions are not on show, or a joined tag line is cut short.
  const hasMore =
    conditions.length > CONDITIONS_SHOWN ||
    conditions.some((condition) => condition.text !== condition.full)
  return (
    <span className="flex min-w-0 flex-col items-start gap-0.5">
      {conditions.slice(0, CONDITIONS_SHOWN).map((condition, index) => (
        <span
          key={`${condition.full}-${index}`}
          title={condition.full}
          className="text-text block max-w-full truncate text-[0.82rem]"
        >
          {condition.text}
        </span>
      ))}
      {hasMore && <MoreConditions collection={collection} lines={conditions} />}
    </span>
  )
}

function ViewButton({
  collection,
  onOpen,
}: {
  collection: CollectionListItem
  onOpen: (collection: CollectionListItem) => void
}) {
  return (
    <button
      type="button"
      aria-label={`View collection ${collection.title}`}
      title="View"
      onClick={() => onOpen(collection)}
      className={ROW_ACTION}
    >
      <EyeIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
    </button>
  )
}

/**
 * A small icon beside a collection's name that opens its page in the Shopify admin in a new tab —
 * the same link as the details page's header, and the same 20px box and 15px icon as the products
 * list's store link. Nothing is drawn when the store or the Shopify id is unknown.
 */
function ShopifyLink({ collection }: { collection: CollectionListItem }) {
  const href = shopifyAdminCollectionUrl(collection.shop, collection.shopify_id)
  if (!href) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${collection.title} in Shopify`}
      title="Open the details page in Shopify"
      className="text-text-muted hover:text-text focus-visible:outline-accent inline-flex h-5 w-5 shrink-0 items-center justify-center leading-none transition-colors focus-visible:outline-2"
    >
      <ShopifyIcon width={17} height={17} />
    </a>
  )
}

/** Opens the collection's page on the public store (`/collections/<handle>`) in a new tab. */
function StorefrontLink({ collection }: { collection: CollectionListItem }) {
  const href = storefrontCollectionUrl(collection.handle)
  if (!href) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${collection.title} on the store`}
      title="Open on the store"
      className="text-text-muted hover:text-text focus-visible:outline-accent inline-flex h-5 w-5 shrink-0 items-center justify-center leading-none transition-colors focus-visible:outline-2"
    >
      <ExternalLinkIcon width={15} height={15} />
    </a>
  )
}

/**
 * The collections: a sticky-header table from `md` up (picture, title and handle, products,
 * store, last updated, View), stacked cards below it. It draws the loading, error
 * and empty states itself.
 */
export function CollectionsList({
  items,
  isPending,
  error,
  hasFilters,
  isStale,
  columns,
  sort,
  order,
  onSort,
  onOpen,
  onDelete,
  onRetry,
  onClearFilters,
  emptyAction,
}: CollectionsListProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)')
  if (error) {
    return (
      <Message>
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="text-text font-semibold">Couldn&apos;t load the collections</p>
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
        <LayersIcon width={28} height={28} />
        <div>
          <p className="text-text font-semibold">No collections found</p>
          <p>
            {hasFilters
              ? 'Nothing matches the current search and filters.'
              : 'This store has no collections yet.'}
          </p>
        </div>
        {hasFilters ? (
          <button type="button" className={MESSAGE_BUTTON} onClick={onClearFilters}>
            Clear all filters
          </button>
        ) : (
          emptyAction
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
        {isPending
          ? Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <li
                key={index}
                aria-hidden="true"
                className="border-border bg-surface h-20 animate-pulse rounded-xl border"
              />
            ))
          : items.map((collection) => (
              <li key={collection.id}>
                <button
                  type="button"
                  onClick={() => onOpen(collection)}
                  className="border-border bg-bg hover:border-accent flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition-colors"
                >
                  <CollectionImage src={collection.image_url} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-[0.88rem] font-semibold">
                      <Highlight text={collection.title} />
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-2 text-[0.78rem]">
                      <TypeBadge type={collection.collection_type} />
                      <span className="text-text-muted">
                        {count(collection.products_count)} products
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
      </ul>
    )
  }

  return (
    <>
      <div
        aria-busy={isPending || isStale}
        className="relative max-h-[min(68svh,760px)] overflow-auto lg:max-h-none lg:min-h-0 lg:flex-1"
      >
        <table
          style={{ minWidth: `${collectionTableMinWidthRem(columns)}rem` }}
          className={`w-full table-fixed border-collapse text-[0.85rem] transition-opacity duration-150 ${dim}`}
        >
          <thead>
            <tr>
              <th className={TH_LEFT} aria-sort={ariaSort(sort === 'title', order)}>
                <SortButton
                  label="Collection"
                  active={sort === 'title'}
                  order={order}
                  onClick={() => onSort('title')}
                />
              </th>
              {columns.map((column) => (
                <th
                  key={column.id}
                  className={column.align === 'left' ? TH_LEFT : TH_CENTER}
                  style={{ width: `${column.width}rem` }}
                  aria-sort={
                    column.sort ? ariaSort(sort === column.sort, order) : undefined
                  }
                >
                  {column.sort ? (
                    <SortButton
                      label={column.label}
                      active={sort === column.sort}
                      order={order}
                      onClick={() => onSort(column.sort as CollectionFilters['sort'])}
                    />
                  ) : (
                    column.label
                  )}
                </th>
              ))}
              <th className={TH_CENTER} style={{ width: `${ACTIONS_COLUMN_REM}rem` }}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {isPending && (
              <tr className="sr-only">
                <td role="status">Loading collections…</td>
              </tr>
            )}
            {isPending
              ? Array.from({ length: SKELETON_ROWS }, (_, row) => (
                  <tr key={row} aria-hidden="true" className="border-border border-b">
                    {Array.from({ length: columns.length + 2 }, (_, cell) => (
                      <td key={cell} className={TD}>
                        <div className="bg-border/70 h-4 w-full max-w-24 animate-pulse rounded" />
                      </td>
                    ))}
                  </tr>
                ))
              : items.map((collection) => (
                  <tr
                    key={collection.id}
                    className="border-border even:bg-surface hover:bg-accent-tint/60 border-b transition-colors"
                  >
                    <td className={`${TD} text-left`}>
                      <span className="flex items-center gap-3">
                        <CollectionImage src={collection.image_url} />
                        <span className="flex min-w-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpen(collection)}
                            className="text-text hover:text-accent cursor-pointer truncate border-none bg-transparent p-0 text-left font-semibold transition-colors"
                            title={collection.title}
                          >
                            <Highlight text={collection.title} />
                          </button>
                          <StorefrontLink collection={collection} />
                          <ShopifyLink collection={collection} />
                        </span>
                      </span>
                    </td>
                    {columns.map((column) => (
                      <td
                        key={column.id}
                        className={`${column.align === 'left' ? `${TD} text-left` : TD_CENTER} overflow-hidden`}
                      >
                        <ColumnCell column={column} collection={collection} />
                      </td>
                    ))}
                    <td className={TD_CENTER}>
                      <span className={ROW_ACTIONS}>
                        <ViewButton collection={collection} onOpen={onOpen} />
                        {onDelete && (
                          <button
                            type="button"
                            aria-label={`Delete collection ${collection.title}`}
                            title="Delete"
                            onClick={() => onDelete(collection)}
                            className={ROW_ACTION_DANGER}
                          >
                            <TrashIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
