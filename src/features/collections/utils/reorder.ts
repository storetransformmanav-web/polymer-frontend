/** The pure rules of dragging a collection's products into a new order. */

/** A product's place in the **whole** collection (1 = first), from its row on a page. */
export const placeInCollection = (page: number, pageSize: number, rowIndex: number) =>
  (page - 1) * pageSize + rowIndex + 1

/** The most moves one Save sends. */
export const MAX_MOVES = 100

/**
 * The rows with the product of row `from` moved to row `to` — from place `fromPlace` of the whole
 * collection to `toPlace` (sequential reordering, not a swap). Every row whose place lies between
 * the two shifts by one, by its **place**, so the places stay right for the next move in any view.
 */
export function withMovedTo<Item extends { position?: number | null }>(
  items: readonly Item[],
  from: number,
  to: number,
  fromPlace: number,
  toPlace: number,
): Item[] {
  const shifted = items.map((item, row) => {
    const place = item.position
    if (row === from) return { ...item, position: toPlace }
    if (typeof place !== 'number') return item
    if (toPlace > fromPlace && place > fromPlace && place <= toPlace)
      return { ...item, position: place - 1 }
    if (toPlace < fromPlace && place >= toPlace && place < fromPlace)
      return { ...item, position: place + 1 }
    return item
  })
  const [moved] = shifted.splice(from, 1)
  shifted.splice(to, 0, moved)
  return shifted
}
