/**
 * The order of the Analytics product cards, as pure rules: what is saved on this browser may be
 * anything, so it is cleaned against the cards that exist now.
 */

/**
 * The saved order made to fit `keys` (the cards that exist, in the answer's own order): unknown and
 * repeated names are dropped, and a card the saved order doesn't know yet is added at the end.
 * Anything unusable gives `keys` as they are.
 */
export function normalizeCardOrder<Key extends string>(
  saved: unknown,
  keys: readonly Key[],
): Key[] {
  if (!Array.isArray(saved)) return [...keys]
  const known = new Set<string>(keys)
  const seen = new Set<string>()
  const order: Key[] = []
  for (const item of saved) {
    if (typeof item === 'string' && known.has(item) && !seen.has(item)) {
      seen.add(item)
      order.push(item as Key)
    }
  }
  for (const key of keys) if (!seen.has(key)) order.push(key)
  return order
}

/** Puts `from` where `to` is (the cards between shift one place); an unknown name changes nothing. */
export function moveCard<Key extends string>(
  order: readonly Key[],
  from: Key,
  to: Key,
): Key[] {
  const start = order.indexOf(from)
  const end = order.indexOf(to)
  if (start < 0 || end < 0 || start === end) return [...order]
  const next = [...order]
  next.splice(start, 1)
  next.splice(end, 0, from)
  return next
}

/** Moves a card one place earlier (`-1`) or later (`1`); at either end it stays. */
export function stepCard<Key extends string>(
  order: readonly Key[],
  key: Key,
  delta: -1 | 1,
): Key[] {
  const target = order[order.indexOf(key) + delta]
  return target === undefined ? [...order] : moveCard(order, key, target)
}
