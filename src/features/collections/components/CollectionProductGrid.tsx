import type { KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { Highlight } from '../../../components/ui/Highlight.tsx'
import { GripIcon } from '../../../components/ui/icons.tsx'
import type { useLinkedState } from '../../../hooks/useLinkedState.ts'
import type { CollectionProduct } from '../../../lib/api/endpoints.ts'
import type { DragOrder } from '../hooks/useDragOrder.ts'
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
  function onKeyDown(event: KeyboardEvent) {
    const step = STEPS[event.key]
    if (!step) return
    event.preventDefault()
    drag.move(index, index + step)
    // The row is redrawn in its new place: keep the keyboard on its handle.
    window.setTimeout(() => document.getElementById(handleId(product.id))?.focus(), 0)
  }
  return (
    <button
      id={handleId(product.id)}
      type="button"
      onKeyDown={onKeyDown}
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
 * The grid view of a collection's products: a small picture with the product's name under it
 * (a link to the product) and its place in the corner.
 */
export function CollectionProductGrid({
  products,
  pending,
  drag,
  linkedState,
}: {
  products: CollectionProduct[]
  pending: boolean
  drag: DragOrder
  linkedState: ReturnType<typeof useLinkedState>
}) {
  const grid =
    'm-0 grid list-none grid-cols-[repeat(auto-fill,minmax(7.75rem,1fr))] gap-3 p-4 sm:p-5'

  if (pending) {
    return (
      <ul aria-hidden="true" className={grid}>
        {Array.from({ length: 12 }, (_, tile) => (
          <li key={tile} className="flex flex-col items-center gap-2 p-2">
            <div className="bg-border/70 h-[5.9rem] w-[5.9rem] animate-pulse rounded-lg" />
            <div className="bg-border/70 h-3 w-20 animate-pulse rounded" />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ul aria-label="Products grid" className={grid}>
      {products.map((product, index) => (
        <li
          key={product.id}
          {...drag.itemProps(index)}
          className={`border-border bg-bg hover:border-accent hover:bg-accent-tint/60 relative flex min-w-0 flex-col items-center gap-1.5 rounded-lg border p-2 text-center transition-colors ${
            drag.enabled ? 'cursor-grab' : ''
          } ${drag.itemClass(index)}`}
        >
          <span className="border-border-strong bg-bg absolute top-1 left-1 z-[1] rounded-md border text-[0.68rem] font-bold">
            {drag.enabled ? (
              <MoveHandle product={product} index={index} drag={drag} />
            ) : (
              <span className="text-text-muted inline-block px-1.5 py-0.5">
                {product.position ?? '—'}
              </span>
            )}
          </span>
          <CollectionImage src={product.image_url} size="tile" />
          <Link
            to={collectionProductPath(product.id)}
            state={linkedState(product.title)}
            draggable={false}
            title={product.title}
            className="text-text hover:text-accent line-clamp-2 w-full text-[0.76rem] leading-snug font-semibold [overflow-wrap:anywhere] no-underline hover:underline"
          >
            <Highlight text={product.title} />
          </Link>
        </li>
      ))}
    </ul>
  )
}
