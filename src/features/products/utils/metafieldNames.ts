/**
 * A metafield's namespace and key as the API accepts them (it answers 422 "The custom field group must be
 * 3 to 255 letters, numbers, '-' or '_'" and "The custom field key must be 2 to 64 …" otherwise). Checked
 * here first, before anything is sent, so the person sees it under the box instead of as a refusal.
 */

export const METAFIELD_NAMESPACE = { min: 3, max: 255 } as const
export const METAFIELD_KEY = { min: 2, max: 64 } as const

const ALLOWED = /^[A-Za-z0-9_-]+$/

function problem(
  label: string,
  value: string,
  { min, max }: { min: number; max: number },
): string | null {
  const text = value.trim()
  if (text === '') return `Enter a ${label.toLowerCase()}`
  if (text.length < min || text.length > max || !ALLOWED.test(text)) {
    return `The ${label.toLowerCase()} must be ${min} to ${max} letters, numbers, - or _`
  }
  return null
}

export const namespaceProblem = (value: string) =>
  problem('Namespace', value, METAFIELD_NAMESPACE)

export const keyProblem = (value: string) => problem('Key', value, METAFIELD_KEY)
