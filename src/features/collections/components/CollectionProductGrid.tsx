import type { KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { Highlight } from '../../../components/ui/Highlight.tsx'
import { GripIcon } from '../../../components/ui/icons.tsx'
import type { useLinkedState } from '../../../hooks/useLinkedState.ts'
import type { CollectionProduct } from '../../../lib/api/endpoints.ts'
import type { DragOrder } from '../../../hooks/useDragOrder.ts'
import { collectionProductPath } from '../utils/ui.ts'
import { CollectionImage } from './CollectionParts.tsx'

/** Arrow keys that move a product one place back or forward. */
const STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
}

const handleId = (product: string) => `collection-move-${product}`

/** Moves an item one place for an arrow key, and keeps the keyboard on it. */
function moveByArrow(
  event: KeyboardEvent,
  index: number,
  drag: DragOrder,
  focusId: string,
) {
  const step = STEPS[event.key]
  if (!step) return
  event.preventDefault()
  drag.move(index, index + step)
  // It is redrawn in its new place.
  window.setTimeout(() => document.getElementById(focusId)?.focus(), 0)
}

const tileId = (product: string) => `collection-tile-${product}`
const TILE_HINT = 'collection-tile-hint'

/** A product's place with its drag handle; from the keyboard, the arrow keys move it. */
export function MoveHandle({
  product,
  index,
  drag,
  className = '',
}: {
  product: CollectionProduct
  index: number
  drag: DragOrder
  className?: string
}) {
  return (
    <button
      id={handleId(product.id)}
      type="button"
      onKeyDown={(event) => moveByArrow(event, index, drag, handleId(product.id))}
      aria-label={`Move ${product.title}, place ${product.position ?? index + 1}. Use the arrow keys`}
      title="Drag to move (or use the arrow keys)"
      className={`text-text-muted hover:text-text inline-flex cursor-grab items-center gap-1 rounded-md border-none bg-transparent px-1 py-0.5 ${className}`}
    >
      <GripIcon width={12} height={12} />
      {product.position ?? '—'}
    </button>
  )
}

/**
 * The grid view of a collection's products: a small picture with the product's place and name
 * under it (a link to the product). While dragging is on, the whole tile is dragged; a focused
 * tile moves with the arrow keys.
 */
export function CollectionProductGrid({
  products,
  pending,
  ghosts = 12,
  drag,
  linkedState,
}: {
  products: CollectionProduct[]
  pending: boolean
  /** How many ghost tiles to draw while the page is being read. */
  ghosts?: number
  drag: DragOrder
  linkedState: ReturnType<typeof useLinkedState>
}) {
  const grid =
    'm-0 grid list-none grid-cols-[repeat(auto-fill,minmax(7.75rem,1fr))] gap-3 p-4 sm:p-5'

  if (pending) {
    return (
      <ul aria-hidden="true" className={grid}>
        {Array.from({ length: ghosts }, (_, tile) => (
          <li key={tile} className="flex flex-col items-center gap-2 p-2">
            <div className="bg-border/70 h-[5.9rem] w-[5.9rem] animate-pulse rounded-lg" />
            <div className="bg-border/70 h-3 w-20 animate-pulse rounded" />
            <div className="bg-border/50 h-3 w-12 animate-pulse rounded" />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <>
      {drag.enabled && (
        <span id={TILE_HINT} className="sr-only">
          Drag to move, or use the arrow keys
        </span>
      )}
      <ul aria-label="Products grid" className={grid}>
        {products.map((product, index) => (
          <li
            key={product.id}
            id={tileId(product.id)}
            {...drag.itemProps(index)}
            tabIndex={drag.enabled ? 0 : undefined}
            aria-describedby={drag.enabled ? TILE_HINT : undefined}
            onKeyDown={
              drag.enabled
                ? (event) => {
                    // Only the tile's own keys, not those of the link inside it.
                    if (event.target !== event.currentTarget) return
                    moveByArrow(event, index, drag, tileId(product.id))
                  }
                : undefined
            }
            className={`border-border bg-bg hover:border-accent hover:bg-accent-tint/60 flex min-w-0 flex-col items-center gap-1.5 rounded-lg border p-2 text-center transition-colors ${
              drag.enabled
                ? 'focus-visible:outline-accent cursor-grab select-none focus-visible:outline-2 active:cursor-grabbing'
                : ''
            } ${drag.itemClass(index)}`}
          >
            <CollectionImage src={product.image_url} size="tile" />
            <Link
              to={collectionProductPath(product.id)}
              state={linkedState(product.title)}
              draggable={false}
              title={product.title}
              className={`text-text hover:text-accent line-clamp-2 w-full text-[0.76rem] leading-snug font-semibold [overflow-wrap:anywhere] no-underline hover:underline ${
                drag.enabled ? 'cursor-grab active:cursor-grabbing' : ''
              }`}
            >
              {product.position != null && (
                <span className="text-text-muted tabular-nums">{product.position}. </span>
              )}
              <Highlight text={product.title} />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
