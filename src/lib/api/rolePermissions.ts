import { ApiError } from './ApiError.ts'

/**
 * Roles and their permissions: `GET /roles` (every role with its `permissions` and `can_edit`, plus
 * `features` — the area names, their heading `group` and which switches to show, `levels`) and
 * `PUT /roles/{role}` `{ permissions: { area: { view, manage } } }`.
 *
 * Read leniently (`features` may be a list or an object keyed by area, `levels` a list of words or
 * an object of booleans); a differently spelt field is one line to fix here. No area, heading or
 * word is written in the app.
 */

type Raw = Record<string, unknown>
const isRaw = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

/** What a role may do in one area. */
export interface AreaAccess {
  view: boolean
  manage: boolean
}

/** One permission area: its key, its words, its heading and which switches it has. */
export interface RoleFeature {
  area: string
  label: string
  group: string
  /** Which switches the area offers (both when the answer does not say). */
  levels: AreaAccess
  /** The only roles this area can be given to (`only_roles`); `null` = any role. */
  onlyRoles: string[] | null
}

function readLevels(value: unknown): AreaAccess {
  if (Array.isArray(value)) {
    const words = value.map((item) => text(item).toLowerCase())
    return { view: words.includes('view'), manage: words.includes('manage') }
  }
  if (isRaw(value)) return { view: value.view !== false, manage: value.manage !== false }
  return { view: true, manage: true }
}

/** `features` from the roles answer, in the order the backend lists them. */
export function readRoleFeatures(value: unknown): RoleFeature[] {
  const rows: [string, unknown][] = Array.isArray(value)
    ? value.map((item) => [
        isRaw(item) ? text(item.area ?? item.name ?? item.key) : '',
        item,
      ])
    : isRaw(value)
      ? Object.entries(value)
      : []
  return rows.flatMap(([key, raw]) => {
    const area = key || (isRaw(raw) ? text(raw.area ?? raw.name ?? raw.key) : '')
    if (!area) return []
    const body = isRaw(raw) ? raw : {}
    return [
      {
        area,
        label: text(body.label ?? body.title),
        group: text(body.group ?? body.heading),
        levels: readLevels(body.levels),
        onlyRoles: Array.isArray(body.only_roles)
          ? body.only_roles.map((item) => text(item)).filter(Boolean)
          : null,
      },
    ]
  })
}

/** A role's permissions, whatever the answer calls the switches. */
export function readAreaAccess(value: unknown): Record<string, AreaAccess> {
  if (!isRaw(value)) return {}
  const result: Record<string, AreaAccess> = {}
  for (const [area, raw] of Object.entries(value)) {
    if (!isRaw(raw)) continue
    result[area] = { view: raw.view === true, manage: raw.manage === true }
  }
  return result
}

/** The body of `POST /roles`: a new role. Its switches are set afterwards, from a user's Permissions. */
export interface RoleCreateBody {
  /** The role's key, as the backend stores it. */
  name: string
  /** The words people see. */
  label: string
  description?: string
  permissions?: Record<string, Partial<AreaAccess>>
}

/** The answer of `PUT /roles/{role}`: the backend's message and, when it sends them, the new switches. */
export function readRoleSave(data: unknown): {
  message: string
  permissions: Record<string, AreaAccess> | null
} {
  if (!isRaw(data)) throw new ApiError('The role answer was not in the expected form.')
  const role = isRaw(data.role) ? data.role : isRaw(data.result) ? data.result : data
  return {
    message: text(data.message),
    permissions: isRaw(role.permissions) ? readAreaAccess(role.permissions) : null,
  }
}
