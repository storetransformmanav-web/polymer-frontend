import { useCallback, useState } from 'react'
import { moveCard, normalizeCardOrder } from '../utils/cardOrder.ts'

const STORAGE_KEY = 'polymer-crm:analytics-card-order'

/** What was chosen last time on this browser; storage can be missing or damaged, so never trust it. */
function load(): unknown {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    return saved ? JSON.parse(saved) : null
  } catch {
    return null
  }
}

/**
 * The order of the product cards: the one the person chose (remembered on this browser, a
 * per-viewer convenience that works the same without storage), fitted to the cards that exist now.
 * `move(from, to)` puts a card where another one is.
 */
export function useCardOrder<Key extends string>(keys: readonly Key[]) {
  const [saved, setSaved] = useState<unknown>(load)
  const order = normalizeCardOrder(saved, keys)

  const move = useCallback(
    (from: Key, to: Key) => {
      const next = moveCard(normalizeCardOrder(saved, keys), from, to)
      setSaved(next)
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // No storage: the order still holds for this visit.
      }
    },
    [saved, keys],
  )

  return { order, move }
}
