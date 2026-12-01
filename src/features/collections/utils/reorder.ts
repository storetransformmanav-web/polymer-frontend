/** The pure rules of dragging a collection's products into a new order. */

/** A product's place in the **whole** collection (1 = first), from its row on a page. */
export const placeInCollection = (page: number, pageSize: number, rowIndex: number) =>
  (page - 1) * pageSize + rowIndex + 1

/**
 * A page's products with one moved from row `from` to row `to`, their positions renumbered —
 * what the screen shows while the backend saves the move.
 */
export function withMoved<Item extends { position?: number | null }>(
  items: readonly Item[],
  from: number,
  to: number,
  page: number,
  pageSize: number,
): Item[] {
  const next = [...items]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next.map((item, index) => ({
    ...item,
    position: placeInCollection(page, pageSize, index),
  }))
}
