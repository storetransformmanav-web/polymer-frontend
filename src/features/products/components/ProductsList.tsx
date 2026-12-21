import { Highlight } from '../../../components/ui/Highlight.tsx'
import { useEffect, useRef, type ReactNode } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
import { CopyButton } from '../../../components/ui/CopyButton.tsx'
import {
  AlertTriangleIcon,
  ExternalLinkIcon,
  EyeIcon,
  LockIcon,
  SearchIcon,
  TrashIcon,
} from '../../../components/ui/icons.tsx'
import {
  ROW_ACTION,
  ROW_ACTION_DANGER,
  ROW_ACTIONS,
  ROW_ACTION_ICON,
} from '../../../components/ui/rowActions.ts'
import { ariaSort, SortButton } from '../../../components/ui/SortButton.tsx'
import { useMediaQuery } from '../../../hooks/useMediaQuery.ts'
import type {
  AccessLock,
  ProductListItem,
  ProductSort,
} from '../../../lib/api/endpoints.ts'
import { formatDate, formatDateTimeAmPm } from '../../../lib/format.ts'
import {
  PRODUCT_ACTIONS_COLUMN_REM,
  productTableMinWidthRem,
  type ProductColumnDef,
} from '../utils/columns.ts'
import {
  formatPriceRange,
  productCreatedAt,
  productCreatedBy,
  productLastUpdatedAt,
  productLastUpdatedBy,
  productSkus,
  storefrontProductUrl,
  statusLabel,
  statusTone,
} from '../utils/format.ts'
import type { ProductEditStatus } from '../../../lib/api/endpoints.ts'
import { useLockedProducts } from '../hooks/useLockedProducts.ts'
import { ProductImage } from './ProductImage.tsx'
import { ProductStatusSelect } from './ProductStatusSelect.tsx'

const TH_BASE =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-2.5 text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase backdrop-blur'
const TH = `${TH_BASE} text-left`
const TH_RIGHT = `${TH_BASE} text-right`
const TH_CENTER = `${TH_BASE} text-center`
// No alignment here: a `text-left` in the base would fight (and beat) the
// `text-center` / `text-right` added per cell. Cells default to left.
const TD = 'overflow-hidden px-3 py-1.5 whitespace-nowrap'
const SKELETON_ROWS = 8

interface ProductsListProps {
  items: ProductListItem[]
  isPending: boolean
  error: string | null
  hasFilters: boolean
  /** Rows belong to the previous query while the new one loads. */
  isStale: boolean
  /** Opens a product's details page. Only the View button / card triggers this. */
  onOpen: (product: ProductListItem) => void
  /** Clicking a row's image opens the quick-view side panel. */
  onQuickView: (product: ProductListItem) => void
  /** Opens a locked product's lock in the side panel (without it no lock icon is drawn). */
  onViewLock?: (lock: AccessLock) => void
  /** Changes a product's status from its row's dropdown (saved at once). */
  onStatusChange: (product: ProductListItem, status: ProductEditStatus) => void
  /** The status being saved for a product, by id — shown in its dropdown meanwhile. */
  statusPending: Readonly<Record<string, ProductEditStatus>>
  /** The backend's message when a status change failed, by product id. */
  statusErrors: Readonly<Record<string, string>>
  /** Asks to delete a product (the trash in its row — the page confirms first). */
  onDelete: (product: ProductListItem) => void
  /** Ids of the ticked rows (the checkbox column). */
  selected: ReadonlySet<string>
  /** Products just saved from the bulk editor: their rows are highlighted for a moment. */
  highlighted?: ReadonlySet<string>
  onToggleSelected: (id: string) => void
  /** Ticks (or unticks) every row on this page. */
  onTogglePage: (checked: boolean) => void
  /** The column the list is sorted by, and the direction (the header buttons show them). */
  sort: ProductSort
  order: 'asc' | 'desc'
  /** A sortable header was clicked: sort by that column (or flip its direction). */
  onSort: (sort: ProductSort) => void
  onRetry: () => void
  onClearFilters: () => void
  /** The columns to draw between Product and Actions, in order (the Columns menu's choice). */
  columns: ProductColumnDef[]
}

function Stock({ value, suffix = '' }: { value: number | null; suffix?: string }) {
  if (value === null) return <span className="text-text-muted">—</span>
  if (value <= 0) return <span className="text-danger font-semibold">Out of stock</span>
  return (
    <span>
      {value.toLocaleString('en-GB')}
      {suffix}
    </span>
  )
}

const DASH = <span className="text-text-muted">—</span>

/** Plain text, cut short with the whole text on hover; a dash when there is none. */
function TextCell({ value }: { value: string }) {
  if (!value) return DASH
  return (
    <span className="block truncate" title={value}>
      {value}
    </span>
  )
}

const dateOrDash = (value: string | null | undefined) => (value ? formatDate(value) : '—')

/** "08 Dec 2026, 10:15 AM" — when it was created, 12-hour with AM / PM; a dash when unknown. */

function CreatedDateCell({ product }: { product: ProductListItem }) {
  const created = productCreatedAt(product)

  return created ? <>{formatDateTimeAmPm(created)}</> : DASH
}

/** What one chosen column shows for one product. */
function ColumnCell({
  column,
  product,
  statusPending,
  statusErrors,
  onStatusChange,
}: {
  column: ProductColumnDef
  product: ProductListItem
  statusPending: ProductsListProps['statusPending']
  statusErrors: ProductsListProps['statusErrors']
  onStatusChange: ProductsListProps['onStatusChange']
}) {
  switch (column.id) {
    case 'variants':
      return <>{product.variants_count.toLocaleString('en-GB')}</>
    case 'status':
      return (
        <ProductStatusSelect
          title={product.title}
          value={statusPending[product.id] ?? product.status}
          saving={product.id in statusPending}
          error={statusErrors[product.id]}
          onChange={(status) => onStatusChange(product, status)}
        />
      )
    case 'inventory':
      return <Stock value={product.total_inventory} />
    case 'price':
      return <span className="font-semibold">{formatPriceRange(product)}</span>
    case 'orders':
      return typeof product.total_orders === 'number' ? (
        <span title={product.selling_label ?? undefined}>
          {product.total_orders.toLocaleString('en-GB')}
        </span>
      ) : (
        DASH
      )
    case 'sku':
      return <TextCell value={productSkus(product)} />
    case 'category':
      return <TextCell value={product.category_name?.trim() ?? ''} />
    case 'product_type':
      return <TextCell value={product.product_type?.trim() ?? ''} />
    case 'vendor':
      return <TextCell value={product.vendor?.trim() ?? ''} />
    case 'tags':
      return <TextCell value={product.tags.join(', ')} />
    case 'handle':
      return <TextCell value={product.handle} />
    case 'store':
      return <TextCell value={product.shop?.name?.trim() ?? ''} />
    case 'created':
      return <CreatedDateCell product={product} />
    case 'created_by':
      return <TextCell value={productCreatedBy(product)} />
    case 'last_updated': {
      const updated = productLastUpdatedAt(product)
      return updated ? <>{formatDateTimeAmPm(updated)}</> : DASH
    }
    case 'last_updated_by':
      return <TextCell value={productLastUpdatedBy(product)} />
    case 'updated':
      return <>{dateOrDash(product.shopify_updated_at)}</>
    case 'synced':
      return <>{dateOrDash(product.synced_at)}</>
  }
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-14 text-center text-[0.9rem]">
      {children}
    </div>
  )
}

const MESSAGE_BUTTON =
  'border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors'

/**
 * The results area: a sticky-header table from `md` up, stacked cards
 * below it. Handles the loading skeleton, error and empty states itself so
 * the page only passes data in.
 */
/**
 * Opens the product's page on the public store — `https://polymeruk.com/products/<handle>` — in
 * a new tab. Sits right beside the copy icon after the name: the same 20px box and 15px icon, so
 * the two line up. Nothing is drawn when the product has no handle (no guessed link).
 */
function ShopifyLink({ product }: { product: ProductListItem }) {
  // Only an active product is on the public store; draft and archived ones get no icon.
  if (String(product.status).toLowerCase() !== 'active') return null
  const href = storefrontProductUrl(product.handle)
  if (!href) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${product.title} on the store`}
      title="Open on the store"
      className="text-text-muted hover:text-text focus-visible:outline-accent inline-flex h-5 w-5 shrink-0 items-center justify-center leading-none transition-colors focus-visible:outline-2"
    >
      <ExternalLinkIcon width={15} height={15} />
    </a>
  )
}

/**
 * A small lock beside the name of a product that is locked: it opens that lock's details in a
 * right-hand panel on this same page (nothing is navigated to). Same 20px box and 15px icon as
 * the copy and store icons, so the three line up. Only drawn for a locked product.
 */
function LockButton({
  product,
  onClick,
}: {
  product: ProductListItem
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`View the lock of ${product.title}`}
      title="Locked — view lock details"
      className="text-accent hover:text-accent-hover focus-visible:outline-accent inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center border-none bg-transparent p-0 leading-none transition-colors focus-visible:outline-2"
    >
      <LockIcon width={15} height={15} />
    </button>
  )
}

const NONE_HIGHLIGHTED: ReadonlySet<string> = new Set()

export function ProductsList({
  items,
  isPending,
  error,
  hasFilters,
  isStale,
  onOpen,
  onQuickView,
  onViewLock,
  onStatusChange,
  statusPending,
  statusErrors,
  onDelete,
  selected,
  highlighted = NONE_HIGHLIGHTED,
  onToggleSelected,
  onTogglePage,
  sort,
  order,
  onSort,
  onRetry,
  onClearFilters,
  columns,
}: ProductsListProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)')
  // Which rows are locked (the locks of the stores on screen, read once and cached). Only the
  // table shows it; the phone cards are one big button, so they have no room for a link.
  const lockOf = useLockedProducts(items, isDesktop && !isPending && !!onViewLock)
  const selectedOnPage = items.filter((product) => selected.has(product.id)).length
  const allSelected = items.length > 0 && selectedOnPage === items.length
  // "Some but not all": a checkbox can only show this through its DOM property.
  const pageBox = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (pageBox.current) {
      pageBox.current.indeterminate = selectedOnPage > 0 && !allSelected
    }
  }, [selectedOnPage, allSelected])

  if (error) {
    return (
      <Message>
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="text-text font-semibold">Couldn&apos;t load products</p>
          <p>{error}</p>
        </div>
        <button type="button" className={MESSAGE_BUTTON} onClick={onRetry}>
          Try again
        </button>
      </Message>
    )
  }

  if (!isPending && items.length === 0) {
    return (
      <Message>
        <SearchIcon width={28} height={28} />
        <div>
          <p className="text-text font-semibold">No products found</p>
          <p>Nothing matches the current search and filters.</p>
        </div>
        {hasFilters && (
          <button type="button" className={MESSAGE_BUTTON} onClick={onClearFilters}>
            Clear all filters
          </button>
        )}
      </Message>
    )
  }

  const dim = isStale ? 'opacity-60' : ''

  if (!isDesktop) {
    return (
      <ul
        aria-busy={isPending || isStale}
        className={`flex flex-col gap-2.5 p-3 transition-opacity duration-150 ${dim}`}
      >
        {isPending && (
          <li role="status" className="sr-only">
            Loading products…
          </li>
        )}
        {isPending
          ? Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <li
                key={index}
                aria-hidden="true"
                className="border-border bg-surface h-24 animate-pulse rounded-xl border"
              />
            ))
          : items.map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => onOpen(product)}
                  aria-label={`View ${product.title}`}
                  className={`hover:border-accent flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                    highlighted.has(product.id)
                      ? 'border-accent bg-accent-tint'
                      : 'border-border bg-bg'
                  }`}
                >
                  <ProductImage src={product.image_url} alt="" productId={product.id} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="line-clamp-2 text-[0.88rem] font-semibold">
                      <Highlight text={product.title} />
                    </span>
                    <span className="text-text-muted truncate text-[0.78rem]">
                      {[product.vendor, product.product_type]
                        .filter(Boolean)
                        .join(' · ') || product.handle}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.82rem]">
                      <span className="font-semibold">{formatPriceRange(product)}</span>
                      <Stock value={product.total_inventory} suffix=" in stock" />
                      <Badge tone={statusTone(product.status)}>
                        {statusLabel(product.status)}
                      </Badge>
                    </span>
                  </span>
                </button>
              </li>
            ))}
      </ul>
    )
  }

  return (
    <div
      aria-busy={isPending || isStale}
      className="relative max-h-[min(68svh,760px)] min-h-0 flex-1 overflow-auto lg:max-h-none"
    >
      <table
        style={{ minWidth: `${productTableMinWidthRem(columns)}rem` }}
        className={`w-full table-fixed border-collapse text-[0.85rem] transition-opacity duration-150 ${dim}`}
      >
        <thead>
          <tr>
            {/* Every column but the product's name has a width of its own; the name takes the rest. */}
            <th className={`${TH} w-12`}>
              <input
                ref={pageBox}
                type="checkbox"
                aria-label="Select all products on this page"
                checked={allSelected}
                disabled={isPending || items.length === 0}
                onChange={(event) => onTogglePage(event.target.checked)}
                className="accent-accent h-4 w-4 cursor-pointer align-middle"
              />
            </th>
            <th className={`${TH} w-16`}>Image</th>
            <th className={TH} aria-sort={ariaSort(sort === 'title', order)}>
              <SortButton
                label="Product"
                active={sort === 'title'}
                order={order}
                onClick={() => onSort('title')}
              />
            </th>
            {columns.map((column) => (
              <th
                key={column.id}
                style={{ width: `${column.width}rem` }}
                className={
                  column.align === 'right'
                    ? TH_RIGHT
                    : column.align === 'center'
                      ? TH_CENTER
                      : TH
                }
                aria-sort={
                  column.sort ? ariaSort(sort === column.sort, order) : undefined
                }
              >
                {column.sort ? (
                  <SortButton
                    label={column.label}
                    active={sort === column.sort}
                    order={order}
                    onClick={() => onSort(column.sort as ProductSort)}
                  />
                ) : (
                  column.label
                )}
              </th>
            ))}
            <th
              className={TH_CENTER}
              style={{ width: `${PRODUCT_ACTIONS_COLUMN_REM}rem` }}
            >
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {isPending && (
            <tr className="sr-only">
              <td role="status">Loading products…</td>
            </tr>
          )}
          {isPending
            ? Array.from({ length: SKELETON_ROWS }, (_, row) => (
                <tr key={row} aria-hidden="true" className="border-border border-b">
                  {Array.from({ length: columns.length + 4 }, (_, cell) => (
                    <td key={cell} className={TD}>
                      <div className="bg-border/70 h-4 w-full max-w-24 animate-pulse rounded" />
                    </td>
                  ))}
                </tr>
              ))
            : items.map((product) => (
                <tr
                  key={product.id}
                  className={`border-border hover:bg-accent-tint/60 border-b transition-colors ${
                    highlighted.has(product.id)
                      ? 'bg-accent-tint shadow-[inset_3px_0_0_var(--color-accent)]'
                      : selected.has(product.id)
                        ? 'bg-accent-tint/40'
                        : 'even:bg-surface'
                  }`}
                >
                  <td className={TD}>
                    <input
                      type="checkbox"
                      aria-label={`Select ${product.title}`}
                      checked={selected.has(product.id)}
                      onChange={() => onToggleSelected(product.id)}
                      className="accent-accent h-4 w-4 cursor-pointer align-middle"
                    />
                  </td>
                  <td className={TD}>
                    <button
                      type="button"
                      aria-label={`Quick view ${product.title}`}
                      onClick={() => onQuickView(product)}
                      className="focus-visible:outline-accent block cursor-zoom-in rounded-md border-none bg-transparent p-0 transition-transform duration-150 hover:scale-110 focus-visible:outline-2"
                    >
                      <ProductImage
                        src={product.image_url}
                        alt=""
                        productId={product.id}
                      />
                    </button>
                  </td>
                  <td className={TD}>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        title={product.title}
                        onClick={() => onOpen(product)}
                        className="hover:text-accent focus-visible:outline-accent block h-5 min-w-0 cursor-pointer truncate rounded-sm border-none bg-transparent p-0 text-left leading-5 font-medium underline-offset-2 transition-colors hover:underline focus-visible:outline-2"
                      >
                        <Highlight text={product.title} />
                      </button>
                      {highlighted.has(product.id) && (
                        <span className="bg-accent text-accent-contrast shrink-0 rounded-md px-1.5 py-0.5 text-[0.68rem] leading-none font-semibold">
                          Updated
                        </span>
                      )}
                      {/* Always visible, right beside the name: copy, then open in Shopify. */}
                      <span className="flex h-5 shrink-0 items-center gap-1">
                        <CopyButton
                          value={product.title}
                          label={`Copy name of ${product.title}`}
                        />
                        <ShopifyLink product={product} />
                        {onViewLock && lockOf(product) && (
                          <LockButton
                            product={product}
                            onClick={() => onViewLock(lockOf(product) as AccessLock)}
                          />
                        )}
                      </span>
                    </div>
                  </td>
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      className={`${TD} ${
                        column.align === 'right'
                          ? 'text-right'
                          : column.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      }`}
                    >
                      <ColumnCell
                        column={column}
                        product={product}
                        statusPending={statusPending}
                        statusErrors={statusErrors}
                        onStatusChange={onStatusChange}
                      />
                    </td>
                  ))}
                  <td className={`${TD} text-center`}>
                    <span className={ROW_ACTIONS}>
                      <button
                        type="button"
                        aria-label={`View ${product.title}`}
                        title="View"
                        onClick={() => onOpen(product)}
                        className={ROW_ACTION}
                      >
                        <EyeIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${product.title}`}
                        title="Delete"
                        onClick={() => onDelete(product)}
                        className={ROW_ACTION_DANGER}
                      >
                        <TrashIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}
