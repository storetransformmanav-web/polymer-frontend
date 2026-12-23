/** Keys that change an object's prototype instead of holding data. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
])

export const isSafeKey = (key: string) => !UNSAFE_KEYS.has(key)

/**
 * `Object.assign` for data that came from outside (a stored copy, an API answer): its own keys are
 * copied, except the ones that would reach the prototype (`__proto__`, `constructor`, `prototype`).
 */
export function safeAssign<T extends object>(
  target: T,
  source: object | null | undefined,
): T {
  if (!source) return target
  for (const key of Object.keys(source)) {
    if (!isSafeKey(key)) continue
    ;(target as Record<string, unknown>)[key] = (source as Record<string, unknown>)[key]
  }
  return target
}
