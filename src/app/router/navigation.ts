import type { ComponentType } from 'react'
import {
  ActivityIcon,
  BarChartIcon,
  BoxesIcon,
  CalendarCheckIcon,
  CalendarIcon,
  ClockIcon,
  DashboardIcon,
  FileTextIcon,
  InventoryIcon,
  LayersIcon,
  LockIcon,
  MailIcon,
  OrdersIcon,
  CreditCardIcon,
  PoundIcon,
  ProductsIcon,
  SlidersIcon,
  StoreIcon,
  TimerIcon,
  UserCogIcon,
  UsersIcon,
  type IconProps,
} from '../../components/ui/icons.tsx'

export interface NavItem {
  to: string
  label: string
  icon: ComponentType<IconProps>
  /** Matches react-router's `end` prop — exact match required. */
  end?: boolean
  /**
   * The page honours the top-bar store dropdown (it sends the API's `shop`
   * filter). Only set this for pages that do — the dropdown is hidden elsewhere.
   */
  shopScoped?: boolean
  /**
   * From `lg` up the page fills the height of the window (the layout stops scrolling as a
   * whole): the page lays itself out in that height and its list scrolls inside its own box.
   */
  fillHeight?: boolean
  /**
   * The name of this page's area in the signed-in user's `permissions` (from `GET /auth/me`; each
   * name has `view` and `manage`): `orders`, `products`, `customers`, `inventory`, `access` (the
   * product locks — not `locks`), `users`, `activity`. The others are `customers_export` (the
   * Customers CSV export button), `sage_invoices`, `roles`, `shops` and `sync` (the Sync buttons).
   * An area the answer doesn't name is allowed: the backend is what really decides, and answers
   * 403 to a hidden screen opened by hand (see `hooks/useAccess.ts`).
   */
  area?: string
  /** Only the `admin` role gets this page (see `hooks/useAccess.ts`). */
  adminOnly?: boolean
  /**
   * A permission area that decides the page when the backend names it: `view: true` opens it to any
   * role, `view: false` hides it. Not named, the `adminOnly` rule applies.
   */
  grantArea?: string
  /** A small status note shown beside the link in the sidebar (e.g. "In Progress"). */
  badge?: string
  /** The top bar shows this page's "Sync" button (it re-imports the page's data from Shopify). */
  syncs?: 'products' | 'orders' | 'customers' | 'collections' | 'inventory'
}

/** A sidebar accordion: a heading that opens to reveal its own links. */
export interface NavGroup {
  label: string
  icon: ComponentType<IconProps>
  items: NavItem[]
}

export type NavEntry = NavItem | NavGroup

export function isNavGroup(entry: NavEntry): entry is NavGroup {
  return 'items' in entry
}

/**
 * What the sidebar renders, in order: plain links and accordion groups.
 * Add an entry here for every new top-level route rather than editing
 * Navbar/AppBar separately.
 */
export const NAV_ENTRIES: NavEntry[] = [
  { to: '/', label: 'Dashboard', icon: DashboardIcon, end: true },
  {
    label: 'Shopify Management',
    icon: StoreIcon,
    items: [
      {
        // Product sales: it reads the products' sales, so it belongs to the products area.
        to: '/analytics',
        label: 'Analytics',
        area: 'products',
        icon: BarChartIcon,
        shopScoped: true,
        fillHeight: true,
      },
      {
        to: '/orders',
        label: 'Orders',
        area: 'orders',
        icon: OrdersIcon,
        // badge: 'In Progress',
        shopScoped: true,
        fillHeight: true,
        syncs: 'orders',
      },
      {
        to: '/products',
        label: 'Products',
        area: 'products',
        icon: ProductsIcon,
        shopScoped: true,
        fillHeight: true,
        syncs: 'products',
      },
      {
        // Collections belong to the products area: `products` view to see them, manage to change.
        to: '/collections',
        label: 'Collections',
        area: 'products',
        icon: LayersIcon,
        shopScoped: true,
        fillHeight: true,
        syncs: 'collections',
      },
      {
        to: '/customers',
        label: 'Customers',
        area: 'customers',
        icon: UsersIcon,
        shopScoped: true,
        syncs: 'customers',
        fillHeight: true,
      },
      {
        to: '/inventory',
        label: 'Inventory',
        area: 'inventory',
        icon: InventoryIcon,
        shopScoped: true,
        fillHeight: true,
        syncs: 'inventory',
      },
      {
        to: '/locks',
        label: 'Lock Management',
        area: 'access',
        icon: LockIcon,
        shopScoped: true,
        fillHeight: true,
      },
      {
        to: '/price-controlling',
        label: 'Price controlling',
        // The backend's permission area for pricing; an area it doesn't name stays allowed.
        area: 'pricing',
        icon: PoundIcon,
        fillHeight: true,
        badge: 'In Progress',
      },
    ],
  },
  {
    // Sage 50: the accounts package's data (not Shopify's), so it is not store-scoped.
    label: 'Sage 50',
    icon: PoundIcon,
    items: [
      {
        to: '/sage/invoices',
        label: 'Invoices',
        area: 'sage_invoices',
        icon: FileTextIcon,
        fillHeight: true,
      },
      {
        to: '/sage/customers',
        label: 'Customers',
        // The backend names no separate customers area, so it follows the Sage 50 one.
        area: 'sage_invoices',
        icon: UsersIcon,
        fillHeight: true,
      },
      {
        to: '/sage/orders',
        label: 'Orders',
        // Likewise: no separate area for the Sage orders.
        area: 'sage_invoices',
        icon: OrdersIcon,
        fillHeight: true,
      },
      {
        to: '/sage/stock',
        label: 'Stock',
        // Likewise: no separate area for the Sage stock.
        area: 'sage_invoices',
        icon: BoxesIcon,
        fillHeight: true,
      },
    ],
  },
  {
    to: '/users',
    label: 'User Management',
    icon: UserCogIcon,
    area: 'users',
    // The page fills the window from `lg`: the table scrolls in its own box, not the page.
    fillHeight: true,
  },
  {
    to: '/activity',
    label: 'Activity Management',
    icon: ActivityIcon,
    area: 'activity',
    // The page fills the window from `lg`: the table scrolls in its own box, not the page.
    fillHeight: true,
  },
  {
    // HRMS: people-management pages. Attendance is available to every signed-in user (an
    // administrator sees everyone, anyone else only their own days — the backend decides).
    label: 'HRMS',
    icon: UsersIcon,
    items: [
      {
        to: '/hrms/attendance',
        label: 'Attendance',
        // No `area`: the backend says attendance is available to every signed-in user (an
        // administrator reads everyone, anyone else only their own days), so a role's permission
        // list can never hide the page. The "office" role may open it too (OFFICE_PATHS).
        icon: CalendarIcon,
        fillHeight: true,
      },
      {
        // Every signed-in employee: balances, Apply and their own requests; HR and administrators get a second tab with everyone's requests to approve or reject.
        to: '/hrms/leave',
        label: 'Leave',
        icon: CalendarCheckIcon,
        fillHeight: true,
        // badge: 'In Progress',
      },
      {
        // Every signed-in employee: their own pay only, read only (`/hr/payroll/…/me`).
        to: '/hrms/my-pay',
        label: 'My Payslips',
        icon: CreditCardIcon,
        fillHeight: true,
      },
      {
        // Administrators and HR: a row per employee for a week or month, with the pay worked out by the backend.
        to: '/hrms/payroll',
        label: 'Payroll',
        adminOnly: true,
        // Finance (and any role the backend gives `payroll` view) sees it too.
        grantArea: 'payroll',
        icon: PoundIcon,
        fillHeight: true,
        // badge: 'In Progress',
      },
      {
        to: '/hrms/settings',
        label: 'Settings',
        adminOnly: true,
        icon: SlidersIcon,
        fillHeight: true,
      },
      {
        // The wording of the emails the backend sends. Administrators and HR, like Settings.
        to: '/hrms/email-templates',
        label: 'Email templates',
        adminOnly: true,
        icon: MailIcon,
        fillHeight: true,
      },
    ],
  },
  {
    // Cron: the scheduled jobs. Shown when `permissions.cron_jobs.view` is true (the admin and hr
    // roles otherwise, as for any `adminOnly` page); `view: false` hides it.
    label: 'Cron',
    icon: TimerIcon,
    items: [
      {
        to: '/cron-jobs',
        label: 'Cron jobs',
        area: 'cron_jobs',
        grantArea: 'cron_jobs',
        adminOnly: true,
        icon: ClockIcon,
        fillHeight: true,
        badge: 'In Progress',
      },
    ],
  },
]

/** The paths inside the Shopify Management group — the pages the "office" role may open. */
export const SHOPIFY_PATHS: ReadonlySet<string> = new Set(
  NAV_ENTRIES.flatMap((entry) =>
    isNavGroup(entry) && entry.label === 'Shopify Management'
      ? entry.items.map((item) => item.to)
      : [],
  ),
)

/**
 * What the "office" role may open: the Shopify Management pages, plus the user's own attendance
 * (every signed-in user has one).
 */
export const OFFICE_PATHS: ReadonlySet<string> = new Set([
  ...SHOPIFY_PATHS,
  '/hrms/attendance',
  '/hrms/leave',
  '/hrms/my-pay',
])

/** The first Shopify Management page — where an "office" user lands. */
export const SHOPIFY_HOME = '/orders'

/**
 * Every routable link, flattened out of the groups. The AppBar uses the
 * active one's `label` as the page heading.
 */
export const NAV_ITEMS: NavItem[] = NAV_ENTRIES.flatMap((entry) =>
  isNavGroup(entry) ? entry.items : [entry],
)
