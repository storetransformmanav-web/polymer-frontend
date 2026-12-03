import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useAppDispatch, useAppSelector } from '../../../app/store/hooks.ts'
import { reorderProductMedia } from '../../../app/store/productsSlice.ts'
import { useDragOrder } from '../../../hooks/useDragOrder.ts'
import type { ProductDetail } from '../../../lib/api/endpoints.ts'
import { movedIds } from '../utils/mediaOrder.ts'
import { useRefreshAfterSave } from './useSaveProduct.ts'
import type { SavedHandler } from './useSectionEdit.ts'

/** How far an arrow key moves a focused picture. */
const ARROW_STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
}

/**
 * Dragging a product's pictures into a new order (Overview thumbnails and the Media tab). A drop,
 * or an arrow key on a focused picture, saves at once with `PUT /products/{id}/media/order`; the
 * first picture is the main one. Pictures are named by their image id.
 *
 * Off while there is nothing to reorder, while a move is being saved, and while new files are
 * still on their way to the product (their arrival is counted by position).
 */
export function useMediaReorder(product: ProductDetail | null, onSaved?: SavedHandler) {
  const dispatch = useAppDispatch()
  const refreshAfterSave = useRefreshAfterSave()
  const id = product?.id ?? ''
  const saving = useAppSelector((state) => Boolean(state.products.reorderingMedia[id]))
  const waiting = useAppSelector(
    (state) =>
      Boolean(state.products.pendingMedia[id]?.items.length) ||
      Boolean(
        state.products.localMedia[id]?.items.some((item) => item.status !== 'failed'),
      ),
  )
  const [error, setError] = useState<string | null>(null)
  const images = product?.images ?? []
  const movable = images.length > 1
  const enabled = movable && !saving && !waiting

  const move = useCallback(
    async (from: number, to: number) => {
      if (!product) return
      const previousIds = product.images.map((image) => image.id)
      const attachmentIds = movedIds(previousIds, from, to)
      if (!attachmentIds) return
      setError(null)
      const result = await dispatch(
        reorderProductMedia({
          id: product.id,
          attachmentIds,
          previousIds,
          shop: product.shop?.key,
        }),
      )
      if (reorderProductMedia.fulfilled.match(result)) {
        const body = { media_order: attachmentIds }
        refreshAfterSave(product.id, body)
        if (result.payload.write) onSaved?.(result.payload.write, product, body)
      } else if (!result.meta.condition) {
        setError(result.payload ?? 'Something went wrong. Please try again.')
        // The image ids may have changed in the store: read the product again.
        refreshAfterSave(product.id, {})
      }
    },
    [dispatch, product, refreshAfterSave, onSaved],
  )

  const drag = useDragOrder(enabled, (from, to) => void move(from, to))
  const indexOf = (imageId: string | undefined) =>
    images.findIndex((image) => image.id === imageId)

  // A picture moved with the keyboard keeps the focus in its new place.
  const container = useRef<HTMLDivElement>(null)
  const refocus = useRef<string | null>(null)
  const order = images.map((image) => image.id).join()
  useEffect(() => {
    if (!refocus.current) return
    const pictures = container.current?.querySelectorAll<HTMLElement>('[data-image-id]')
    Array.from(pictures ?? [])
      .find((picture) => picture.dataset.imageId === refocus.current)
      ?.focus()
    refocus.current = null
  }, [order])

  return {
    /** Put on the element that holds the pictures. */
    container,
    enabled,
    movable,
    saving,
    waiting: movable && waiting,
    error,
    /** The drag handlers of a picture's tile; none when it can't be moved. */
    itemProps: (imageId: string | undefined) => {
      const index = indexOf(imageId)
      return index < 0 ? {} : drag.itemProps(index)
    },
    itemClass: (imageId: string | undefined) => {
      const index = indexOf(imageId)
      return index < 0 ? '' : drag.itemClass(index)
    },
    /** For the picture's button: arrow keys move it one place. */
    keyProps: (imageId: string | undefined) => ({
      'data-image-id': imageId,
      onKeyDown: (event: KeyboardEvent) => {
        const step = ARROW_STEPS[event.key]
        const index = indexOf(imageId)
        if (!step || !enabled || index < 0 || !imageId) return
        event.preventDefault()
        if (index + step < 0 || index + step >= images.length) return
        refocus.current = imageId
        void move(index, index + step)
      },
    }),
  }
}

export type MediaReorder = ReturnType<typeof useMediaReorder>
