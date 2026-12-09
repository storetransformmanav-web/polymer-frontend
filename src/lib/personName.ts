/**
 * A person (or app) named by a backend answer: text as it is, or a user object's `full_name`,
 * `name`, first + last name or `email`; '' when it says nothing usable. Used for the "created by" /
 * "updated by" fields, which the backend may send either way.
 */
/** The first of these answer fields that names someone; '' when none does. */
export const firstPersonName = (...values: unknown[]): string =>
  values.map(personName).find((name) => name !== '') ?? ''

export function personName(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ''
  const user = value as Record<string, unknown>
  const text = (key: string) => (typeof user[key] === 'string' ? user[key].trim() : '')
  const joined = [text('first_name'), text('last_name')].filter(Boolean).join(' ')
  return text('full_name') || text('name') || joined || text('email')
}
