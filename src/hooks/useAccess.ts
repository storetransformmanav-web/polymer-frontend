import { useMemo } from 'react'
import { useAppSelector } from '../app/store/hooks.ts'
import {
  NAV_ENTRIES,
  OFFICE_PATHS,
  SHOPIFY_PATHS,
  isNavGroup,
  type NavEntry,
  type NavItem,
} from '../app/router/navigation.ts'
import type { AuthUser } from '../lib/api/endpoints.ts'

type Permissions = AuthUser['permissions']

/** The `hr` role always gets User Management (the backend's permissions may leave it out). */
const hrOpensUsers = (role: string | null | undefined, area?: string) =>
  area === 'users' && role?.trim().toLowerCase() === 'hr'

const mayView = (permissions: Permissions, area?: string, role?: string | null) =>
  !area || hrOpensUsers(role, area) || permissions?.[area]?.view !== false

/** The role that only sees the Shopify Management pages (Orders, Products, Customers, Inventory, Lock Management). */
const OFFICE_ROLE = 'office'

/** True for the "office" role, whatever the backend's letter case. */
export const isOfficeRole = (role?: string | null) =>
  role?.trim().toLowerCase() === OFFICE_ROLE

const ADMIN_ROLES = new Set(['admin', 'hr'])

/**
 * An `adminOnly` page is for the `admin` and `hr` roles (any letter case; only a role that is
 * known and is neither hides it). The "office" role may open only its own list of pages.
 */
const roleAllows = (
  permissions: Permissions,
  role: string | null | undefined,
  item: NavItem,
) => {
  const granted = item.grantArea ? permissions?.[item.grantArea]?.view : undefined
  if (granted === false) return false
  const needsRole = item.adminOnly && granted !== true
  if (needsRole && role && !ADMIN_ROLES.has(role.trim().toLowerCase())) return false
  return !isOfficeRole(role) || OFFICE_PATHS.has(item.to)
}

/**
 * The sidebar for these permissions: a page the user may not view is left out, and so is a group
 * with no page left. Only an explicit `view: false` hides anything. The "office" role sees only the
 * Shopify Management group.
 */
export function visibleNavEntries(
  permissions: Permissions,
  entries: NavEntry[] = NAV_ENTRIES,
  role?: string | null,
  shopKeys?: readonly string[] | null,
): NavEntry[] {
  // A non-admin with no store has nothing to manage in Shopify: those pages are left out.
  const noStore =
    Array.isArray(shopKeys) &&
    shopKeys.length === 0 &&
    role?.trim().toLowerCase() !== 'admin'
  return entries.flatMap((entry): NavEntry[] => {
    if (noStore && isNavGroup(entry) && entry.items.every((i) => SHOPIFY_PATHS.has(i.to)))
      return []
    if (!isNavGroup(entry)) {
      return roleAllows(permissions, role, entry) &&
        mayView(permissions, entry.area, role)
        ? [entry]
        : []
    }
    const items = entry.items.filter(
      (item: NavItem) =>
        roleAllows(permissions, role, item) && mayView(permissions, item.area, role),
    )
    return items.length > 0 ? [{ ...entry, items }] : []
  })
}

const usePermissions = () =>
  useAppSelector((state) => state.auth.session?.user.permissions)

const useRole = () => useAppSelector((state) => state.auth.session?.user.role)

export function useVisibleNavEntries(): NavEntry[] {
  const permissions = usePermissions()
  const role = useRole()
  const shopKeys = useAppSelector((state) => state.auth.session?.user.shop_keys)
  return useMemo(
    () => visibleNavEntries(permissions, NAV_ENTRIES, role, shopKeys),
    [permissions, role, shopKeys],
  )
}

/**
 * Whether the signed-in user may open this page: not hidden by their role ("office" has only the
 * Shopify Management pages) and not `view: false` in their permissions. Like everything here it only
 * tidies the screen — the backend is the protection.
 */
export function useCanOpen(item?: NavItem): boolean {
  const permissions = usePermissions()
  const role = useRole()
  if (!item) return true
  return roleAllows(permissions, role, item) && mayView(permissions, item.area, role)
}

/** True when the signed-in user has the "office" role. */
/** True for the `admin` and `hr` roles (any letter case): they may view and change a user's security PIN. */
export function useCanManagePin(): boolean {
  const role = useRole()?.trim().toLowerCase()
  return role === 'admin' || role === 'hr'
}

/**
 * The roles an `hr` user may see and add on User Management. A role is matched by its name or its
 * label with everything but letters and digits dropped, so "warehouse_staff" and "Warehouse Staff"
 * are the same. Like everything here this only tidies the screen — the backend must refuse the rest.
 */
const HR_USER_ROLES = new Set(['driver', 'office', 'warehousestaff'])

const roleKey = (value?: string | null) =>
  (value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')

/** True for the `hr` role (any letter case). */
export const isHrRole = (role?: string | null) => role?.trim().toLowerCase() === 'hr'

/** Whether an `hr` user may see / add this role (by its name or its label). */
export const isHrUserRole = (role: { name: string; label?: string | null }) =>
  HR_USER_ROLES.has(roleKey(role.name)) || HR_USER_ROLES.has(roleKey(role.label))

/** True when the signed-in user is `hr`: User Management then shows only Driver, Office and Warehouse Staff. */
export function useIsHr(): boolean {
  return isHrRole(useRole())
}

/** True when the signed-in user is an administrator (the role `admin`, any letter case). */
export function useIsAdmin(): boolean {
  return useRole()?.trim().toLowerCase() === 'admin'
}

/** True for the `admin` and `hr` roles: the Leave page then also shows every employee's requests. */
export function useIsAdminOrHr(): boolean {
  const role = useRole()?.trim().toLowerCase()
  return role === 'admin' || role === 'hr'
}

/**
 * True for the `admin`, `hr` and `finance` roles: they see every employee's leave and may export
 * it. Finance only reads — assigning and editing stay with `useIsAdminOrHr`.
 */
export function useCanSeeAllLeave(): boolean {
  const role = useRole()?.trim().toLowerCase()
  return role === 'admin' || role === 'hr' || role === 'finance'
}

/** True for a non-admin whose store list is known and empty: Shopify Management is hidden for them. */
export function useHasNoStore(): boolean {
  const role = useRole()
  const shopKeys = useAppSelector((state) => state.auth.session?.user.shop_keys)
  return (
    Array.isArray(shopKeys) &&
    shopKeys.length === 0 &&
    role?.trim().toLowerCase() !== 'admin'
  )
}

export function useIsOffice(): boolean {
  return isOfficeRole(useRole())
}

/**
 * What the signed-in user may do in an area of the app, from `user.permissions`. **This only tidies
 * the screen — it is not the protection**: the stored session can be edited in the browser, so the
 * backend must refuse what isn't allowed. That is also why an area the answer doesn't name (or a
 * session without permissions) stays allowed: the backend's answer then decides.
 */
export function useAccess(area?: string): { canView: boolean; canManage: boolean } {
  const permissions = usePermissions()
  const role = useRole()
  return {
    canView: mayView(permissions, area, role),
    canManage: !area || hrOpensUsers(role, area) || permissions?.[area]?.manage !== false,
  }
}
