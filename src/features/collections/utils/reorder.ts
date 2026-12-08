/** The pure rules of dragging a collection's products into a new order. */

/** A product's place in the **whole** collection (1 = first), from its row on a page. */
export const placeInCollection = (page: number, pageSize: number, rowIndex: number) =>
  (page - 1) * pageSize + rowIndex + 1
