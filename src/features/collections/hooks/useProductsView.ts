import { useState } from 'react'

export type ProductsView = 'grid' | 'list'

const KEY = 'polymer-crm:collection-products-view'

/** A viewer's convenience only: it works the same when the browser has no storage. */
function saved(): ProductsView {
  try {
    return localStorage.getItem(KEY) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
}

/** Whether a collection's products are shown as a grid or a list, remembered in this browser. */
export function useProductsView() {
  const [view, setView] = useState<ProductsView>(saved)
  function choose(next: ProductsView) {
    setView(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // Not remembered; the choice still applies now.
    }
  }
  return [view, choose] as const
}
