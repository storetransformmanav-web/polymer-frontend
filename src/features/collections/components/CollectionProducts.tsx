import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../../components/ui/Badge.tsx'
import { DETAIL_CARD } from '../../../components/ui/DetailSection.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HighlightQuery, Highlight } from '../../../components/ui/Highlight.tsx'
import {
  AlertTriangleIcon,
  EyeIcon,
  GridIcon,
  ListIcon,
  PlusIcon,
  ProductsIcon,
  SearchIcon,
  TrashIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import {
  ROW_ACTION,
  ROW_ACTION_DANGER,
  ROW_ACTIONS,
  ROW_ACTION_ICON,
} from '../../../components/ui/rowActions.ts'
import { SelectField, type SelectOption } from '../../../components/ui/SelectField.tsx'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import { useLinkedState } from '../../../hooks/useLinkedState.ts'
import {
  COLLECTION_PRODUCT_STATUSES,
  type CollectionDetail,
  type CollectionProduct,
  type CollectionProductSort,
} from '../../../lib/api/endpoints.ts'
import { formatPrice } from '../../../lib/format.ts'
import {
  COLLECTION_PRODUCT_PAGE_SIZES,
  type CollectionProductsState,
  type useCollectionDetails,
  wasRefused,
} from '../hooks/useCollections.ts'
import { isSmart } from '../utils/collectionDraft.ts'
import { MAX_MOVES } from '../utils/reorder.ts'
import { useProductsView } from '../hooks/useProductsView.ts'
import { useDragOrder } from '../../../hooks/useDragOrder.ts'
import { CollectionProductGrid, MoveHandle } from './CollectionProductGrid.tsx'
import { CollectionConfirm } from './CollectionConfirm.tsx'
import { ProductPicker, type PickedProduct } from './CollectionFormParts.tsx'
import { CollectionImage, Message } from './CollectionParts.tsx'
import {
  collectionProductPath,
  count,
  MESSAGE_BUTTON,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from '../utils/ui.ts'

const SORT_OPTIONS: SelectOption[] = [
  { value: 'position', label: 'Collection order' },
  { value: 'title', label: 'Title' },
  { value: 'price', label: 'Price' },
  { value: 'inventory', label: 'Inventory' },
  { value: 'created', label: 'Date created' },
  { value: 'updated', label: 'Last updated' },
]

const ORDER_OPTIONS: SelectOption[] = [
  { value: 'asc', label: 'Ascending' },
  { value: 'desc', label: 'Descending' },
]

/** Word for a product status the API names (`active` → "Active"). */
const statusWord = (status: string) =>
  status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()

/** The Status dropdown: every status, then each one with its count for the whole collection. */
function statusOptions(counts: Record<string, number> | null): SelectOption[] {
  const known = new Map(
    Object.entries(counts ?? {}).map(([key, value]) => [key.toLowerCase(), value]),
  )
  const total = counts ? [...known.values()].reduce((sum, value) => sum + value, 0) : null
  const statuses = [
    ...COLLECTION_PRODUCT_STATUSES,
    ...[...known.keys()].filter(
      (key) => !(COLLECTION_PRODUCT_STATUSES as readonly string[]).includes(key),
    ),
  ]
  const withCount = (label: string, value: number | null | undefined) =>
    value == null ? label : `${label} (${value.toLocaleString('en-GB')})`
  return [
    { value: '', label: withCount('All statuses', total) },
    ...statuses.map((status) => ({
      value: status,
      label: withCount(statusWord(status), counts ? (known.get(status) ?? 0) : null),
    })),
  ]
}

const VIEWS = [
  { id: 'grid', label: 'Grid view', icon: GridIcon },
  { id: 'list', label: 'List view', icon: ListIcon },
] as const

const TOOL_BUTTON =
  'inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 text-[0.76rem] font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50'
const TOOL_SECONDARY = `${TOOL_BUTTON} border-border bg-bg text-text hover:border-accent`
const TOOL_PRIMARY = `${TOOL_BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`
/** A thin rule between the toolbar's groups (only where they sit in one row). */
const DIVIDER = 'bg-border-strong hidden h-5 w-px shrink-0 lg:block'

const TH =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-2.5 align-middle text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase'
const TD = 'px-3 py-2 align-middle whitespace-nowrap'
/** A ghost (placeholder) shape shown while a page of products is being read. */
const GHOST = 'bg-border/70 animate-pulse rounded'
/** Varied name lengths, so the ghost rows read like a list rather than a block. */
const GHOST_WIDTHS = [62, 45, 74, 52, 68, 40, 57, 70]
/** At most this many ghost rows / tiles, whatever the page size. */
const MAX_GHOSTS = 12

const statusTone = (status: string | null | undefined) => {
  const value = (status ?? '').toUpperCase()
  return value === 'ACTIVE' ? 'success' : value === 'ARCHIVED' ? 'danger' : 'neutral'
}

function priceOf(product: CollectionProduct, currency: string | null | undefined) {
  const min = formatPrice(product.price_min, currency)
  const max = formatPrice(product.price_max, currency)
  return max !== '—' && max !== min ? `${min} – ${max}` : min
}

/** A message at the top of the collection's page. */
export type PageNotice = { tone: 'success' | 'error'; text: string }

type Details = ReturnType<typeof useCollectionDetails>

/**
 * The **Products** tab: one page at a time (`products_page`; the next pages, a search or a sort
 * come from `GET /collections/{id}/products`), searchable by title or SKU and sortable, shown as a
 * **grid** of small pictures or a **list** (the table). In the collection's own order, someone who
 * may manage products can **drag** products to other places (or use the arrow keys on a
 * handle), as many as they like, then **Save order** sends them in one request. A manual
 * collection can take products in (**Add products** — those already in it are hidden) and give
 * them up (the bin on a row), each after a question; an automated one is filled by its conditions.
 */
export function CollectionProducts({
  collection,
  details,
  canManage,
  onMoveNotice,
  productOrder,

  onSave,
}: {
  collection: CollectionDetail
  details: Details
  canManage: boolean
  /** Where a drag's result is shown (the page's tab header); null clears it. */
  onMoveNotice?: (notice: PageNotice | null) => void
  /** The collection's saved product order (its dropdown), shown after Sort by and Order. */
  productOrder?: ReactNode

  /** Sends `products_add` / `products_remove`; resolves with the backend's message. */
  onSave: (change: {
    products_add?: string[]
    products_remove?: string[]
  }) => Promise<void>
}) {
  const manual = !isSmart(collection.collection_type)
  const editable = manual && canManage && collection.editable !== false
  const table = details.table
  const ghostCount = Math.min(table.pageSize, MAX_GHOSTS)
  const page = details.productsPage
  const currency = collection.shop?.currency
  const [search, setSearch] = useDebouncedField(table.search, (value) =>
    details.setTable({ search: value }),
  )
  const [adding, setAdding] = useState(false)
  const [picked, setPicked] = useState<PickedProduct[]>([])
  const [confirmAdd, setConfirmAdd] = useState(false)
  const [removing, setRemoving] = useState<CollectionProduct | null>(null)
  // A product's name and View icon are links to its own page (a "Product" tab, like an order's
  // items): they carry where they were opened from, so Back returns to this tab.
  const linkedState = useLinkedState()
  const inCollection = new Set(details.products.map((product) => product.id))
  const shop = collection.shop?.key ?? ''
  const [view, setView] = useProductsView()
  const dragging = canManage && Boolean(details.canDrag)
  const pendingMoves = details.pendingMoves ?? 0
  // Unsaved moves belong to this page and view, so nothing that changes it is offered until then.
  const locked = pendingMoves > 0
  const drag = useDragOrder(dragging, (from, to) => {
    onMoveNotice?.(
      details.moveProduct(from, to) === 'full'
        ? { tone: 'error', text: `Save first: one save holds ${MAX_MOVES} moves.` }
        : null,
    )
  })

  // The backend's message after a save (it goes after a few seconds); a failure stays.
  const clearNotice = useRef<number | undefined>(undefined)
  useEffect(
    () => () => {
      window.clearTimeout(clearNotice.current)
      onMoveNotice?.(null)
    },
    [onMoveNotice],
  )

  async function save() {
    window.clearTimeout(clearNotice.current)
    onMoveNotice?.(null)
    try {
      const message = await details.saveOrder()
      if (message === null) return
      onMoveNotice?.({ tone: 'success', text: message })
      clearNotice.current = window.setTimeout(() => onMoveNotice?.(null), 3000)
    } catch (error) {
      const text = toUserMessage(error)
      onMoveNotice?.({
        tone: 'error',
        text: wasRefused(error)
          ? text
          : `${text} Check the order before moving more: it may have been saved.`,
      })
    }
  }

  // Why dragging is off, or that a move is being saved (null: nothing to say).
  const note = !canManage
    ? null
    : collection.sort_order?.toUpperCase() !== 'MANUAL'
      ? 'To drag and drop, set Product order to Manually.'
      : !details.inCollectionOrder
        ? 'Dragging is off here: the products on this page have no place in the collection to move to. Sort by Collection order to drag.'
        : null

  return (
    <section
      // `clip`, not `hidden`: the unsaved-order bar stays in view while the page scrolls.
      className={`${DETAIL_CARD} flex flex-col overflow-clip`}
      aria-label="Products"
    >
      {/* One toolbar: the view, this table's search and sorting, then the store's product order.
          One row on a desktop, wrapping when narrower. */}
      <div
        role="toolbar"
        aria-label="Collection products"
        className="bg-accent-tint/40 flex flex-wrap items-center gap-2 px-3 py-2"
      >
        <div
          role="tablist"
          aria-label="Product view"
          className="border-border flex h-8 shrink-0 overflow-hidden rounded-lg border"
        >
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={view === item.id}
              aria-label={item.label}
              title={item.label}
              onClick={() => setView(item.id)}
              className={`inline-flex w-9 cursor-pointer items-center justify-center border-none transition-colors ${
                view === item.id
                  ? 'bg-accent text-accent-contrast'
                  : 'bg-bg text-text-muted hover:text-text'
              }`}
            >
              <item.icon width={15} height={15} />
            </button>
          ))}
        </div>
        <span aria-hidden="true" className={DIVIDER} />
        <label
          inert={locked}
          className="border-border bg-bg focus-within:border-accent flex h-8 min-w-0 flex-1 basis-40 items-center gap-2 rounded-lg border px-2.5 inert:opacity-50"
        >
          <SearchIcon width={14} height={14} className="text-text-muted shrink-0" />
          <span className="sr-only">Search the collection’s products</span>
          <input
            type="search"
            value={search}
            maxLength={200}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by product title or SKU..."
            className="text-text placeholder:text-text-muted min-w-0 flex-1 border-none bg-transparent text-[0.76rem] font-medium text-ellipsis outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearch('')}
              className="text-text-muted hover:text-text inline-flex cursor-pointer border-none bg-transparent p-0.5"
            >
              <XIcon width={13} height={13} />
            </button>
          )}
        </label>
        <span aria-hidden="true" className={DIVIDER} />
        <div className="w-36 max-w-full inert:opacity-50" title="Sort by" inert={locked}>
          <SelectField
            compact
            hideLabel
            id="collection-products-sort"
            label="Sort by"
            value={table.sort}
            options={SORT_OPTIONS}
            onChange={(sort) => details.setTable({ sort: sort as CollectionProductSort })}
          />
        </div>
        <div className="w-29 max-w-full inert:opacity-50" title="Order" inert={locked}>
          <SelectField
            compact
            hideLabel
            id="collection-products-order"
            label="Order"
            value={table.order}
            options={ORDER_OPTIONS}
            onChange={(order) =>
              details.setTable({ order: order as CollectionProductsState['order'] })
            }
          />
        </div>
        <span aria-hidden="true" className={DIVIDER} />
        <div
          className="w-40 max-w-full inert:opacity-50"
          title="Product status"
          inert={locked}
        >
          <SelectField
            compact
            hideLabel
            id="collection-products-status"
            label="Product status"
            value={table.status}
            options={statusOptions(details.statusCounts)}
            onChange={(status) => details.setTable({ status })}
          />
        </div>
        {(details.productTypes.length > 0 || table.productType) && (
          <div
            className="w-40 max-w-full inert:opacity-50"
            title="Product type"
            inert={locked}
          >
            <SelectField
              compact
              hideLabel
              id="collection-products-type"
              label="Product type"
              value={table.productType}
              options={[
                { value: '', label: 'All product types' },
                ...[
                  ...details.productTypes,
                  ...(table.productType &&
                  !details.productTypes.includes(table.productType)
                    ? [table.productType]
                    : []),
                ].map((type) => ({ value: type, label: type })),
              ]}
              onChange={(productType) => details.setTable({ productType })}
            />
          </div>
        )}
        {productOrder && (
          <>
            <span aria-hidden="true" className={DIVIDER} />
            <div
              className="flex min-w-0 items-center gap-2 inert:opacity-50"
              inert={locked}
            >
              <span className="text-text text-[0.76rem] font-semibold whitespace-nowrap">
                Product order
              </span>
              <span className="text-[0.76rem] font-medium">{productOrder}</span>
            </div>
          </>
        )}
        {editable && (
          <button
            type="button"
            className={adding ? TOOL_SECONDARY : TOOL_PRIMARY}
            aria-expanded={adding}
            disabled={locked}
            onClick={() => {
              setAdding(!adding)
              setPicked([])
            }}
          >
            {adding ? (
              <XIcon width={14} height={14} />
            ) : (
              <PlusIcon width={14} height={14} />
            )}
            {adding ? 'Close' : 'Add products'}
          </button>
        )}
      </div>

      {adding && editable && !locked && (
        <div className="border-border bg-surface flex flex-col gap-3 border-t p-4 sm:p-5">
          <h3 className="m-0 text-[0.95rem] font-bold">Add products</h3>
          <ProductPicker
            shop={shop}
            picked={picked}
            onChange={setPicked}
            exclude={inCollection}
            idPrefix="collection-add"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className={SECONDARY_BUTTON}
              onClick={() => {
                setAdding(false)
                setPicked([])
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className={PRIMARY_BUTTON}
              disabled={picked.length === 0}
              onClick={() => setConfirmAdd(true)}
            >
              <PlusIcon width={16} height={16} />
              {picked.length > 0
                ? `Add ${picked.length} to collection`
                : 'Add to collection'}
            </button>
          </div>
        </div>
      )}

      {note && (
        <p className="border-border text-text-muted m-0 border-t px-4 py-2.5 text-[0.8rem] sm:px-5">
          {note}
        </p>
      )}

      {locked && (
        <div
          role="region"
          aria-label="Unsaved order"
          className="border-border bg-warning-bg sticky top-0 z-[3] flex flex-wrap items-center gap-2 border-t px-4 py-2 sm:px-5"
        >
          <p className="text-text m-0 mr-auto text-[0.8rem] font-semibold">
            {pendingMoves === 1 ? '1 unsaved move' : `${pendingMoves} unsaved moves`}
            <span className="text-text-muted font-medium">
              {' '}
              · Nothing is sent until you press Save order.
            </span>
          </p>
          <button
            type="button"
            className={TOOL_SECONDARY}
            disabled={details.isMoving}
            onClick={() => {
              onMoveNotice?.(null)
              details.discardOrder()
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className={TOOL_PRIMARY}
            disabled={details.isMoving}
            onClick={() => void save()}
          >
            {details.isMoving ? 'Saving…' : 'Save order'}
          </button>
        </div>
      )}

      <div className="border-border relative overflow-auto border-t">
        {details.productsFetching && (
          <div
            aria-hidden="true"
            className="bg-accent absolute inset-x-0 top-0 z-[2] h-0.5 animate-pulse"
          />
        )}
        {details.productsError ? (
          <Message>
            <AlertTriangleIcon width={28} height={28} className="text-danger" />
            <p>{details.productsError}</p>
            <button
              type="button"
              className={MESSAGE_BUTTON}
              onClick={details.retryProducts}
            >
              Try again
            </button>
          </Message>
        ) : !details.productsLoading && details.products.length === 0 ? (
          <Message>
            <ProductsIcon width={28} height={28} />
            <p>
              {table.search.trim() || table.status || table.productType
                ? 'No product in this collection matches your search and filters.'
                : manual
                  ? 'This collection has no products yet.'
                  : 'No product matches the conditions yet. Shopify can take a few seconds — open the collection again shortly.'}
            </p>
          </Message>
        ) : (
          <HighlightQuery query={table.search}>
            {view === 'grid' ? (
              <CollectionProductGrid
                products={details.products}
                pending={details.productsLoading}
                ghosts={ghostCount}
                drag={drag}
                linkedState={linkedState}
              />
            ) : (
              <table className="w-full min-w-[820px] border-collapse text-[0.85rem]">
                <thead>
                  <tr>
                    <th className={`${TH} w-14 text-center`}>position</th>
                    <th className={`${TH} text-left`}>Product</th>
                    <th className={`${TH} text-left`}>SKU</th>
                    <th className={`${TH} text-center`}>Status</th>
                    <th className={`${TH} text-right`}>Inventory</th>
                    <th className={`${TH} text-right`}>Price</th>
                    <th className={`${TH} w-24 text-center`}>Actions</th>
                  </tr>
                </thead>
                <tbody aria-busy={details.productsLoading || undefined}>
                  {details.productsLoading
                    ? Array.from({ length: ghostCount }, (_, row) => (
                        <tr
                          key={row}
                          aria-hidden="true"
                          className="border-border even:bg-surface border-b"
                        >
                          <td className={`${TD} text-center`}>
                            <div className={`${GHOST} mx-auto h-3.5 w-6`} />
                          </td>
                          <td className={TD}>
                            <div className="flex items-center gap-2.5">
                              <div className={`${GHOST} h-8 w-8 shrink-0 rounded-md`} />
                              <div
                                className={`${GHOST} h-3.5`}
                                style={{
                                  width: `${GHOST_WIDTHS[row % GHOST_WIDTHS.length]}%`,
                                }}
                              />
                            </div>
                          </td>
                          <td className={TD}>
                            <div className={`${GHOST} h-3.5 w-20`} />
                          </td>
                          <td className={`${TD} text-center`}>
                            <div className={`${GHOST} mx-auto h-5 w-16 rounded-full`} />
                          </td>
                          <td className={`${TD} text-right`}>
                            <div className={`${GHOST} ml-auto h-3.5 w-10`} />
                          </td>
                          <td className={`${TD} text-right`}>
                            <div className={`${GHOST} ml-auto h-3.5 w-16`} />
                          </td>
                          <td className={`${TD} text-center`}>
                            <div className={`${GHOST} mx-auto h-7 w-16 rounded-md`} />
                          </td>
                        </tr>
                      ))
                    : details.products.map((product, index) => (
                        <tr
                          key={product.id}
                          {...drag.itemProps(index)}
                          className={`border-border even:bg-surface hover:bg-accent-tint/60 border-b transition-colors ${
                            drag.enabled ? 'cursor-grab' : ''
                          } ${drag.itemClass(index)}`}
                        >
                          <td className={`${TD} text-text-muted text-center`}>
                            {drag.enabled ? (
                              <MoveHandle product={product} index={index} drag={drag} />
                            ) : (
                              (product.position ?? '—')
                            )}
                          </td>
                          <td className={`${TD} max-w-0`}>
                            <span className="flex items-center gap-3">
                              <CollectionImage src={product.image_url} />
                              <span className="flex min-w-0 flex-col">
                                <Link
                                  to={collectionProductPath(product.id)}
                                  state={linkedState(product.title)}
                                  draggable={false}
                                  className="text-text hover:text-accent truncate text-left font-semibold no-underline transition-colors hover:underline"
                                  title={`Open ${product.title}`}
                                >
                                  <Highlight text={product.title} />
                                </Link>
                                <span className="text-text-muted truncate text-[0.75rem]">
                                  {[product.vendor, product.product_type]
                                    .filter(Boolean)
                                    .join(' · ') || '—'}
                                </span>
                              </span>
                            </span>
                          </td>
                          <td className={`${TD} text-text-muted`}>
                            {product.sku ? <Highlight text={product.sku} /> : '—'}
                          </td>
                          <td className={`${TD} text-center`}>
                            {product.status ? (
                              <Badge tone={statusTone(product.status)}>
                                {product.status.toLowerCase()}
                              </Badge>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className={`${TD} text-right`}>
                            {count(product.total_inventory)}
                          </td>
                          <td className={`${TD} text-right font-semibold`}>
                            {priceOf(product, currency)}
                          </td>
                          <td className={`${TD} text-center`}>
                            <span className={ROW_ACTIONS}>
                              <Link
                                to={collectionProductPath(product.id)}
                                state={linkedState(product.title)}
                                aria-label={`View ${product.title}`}
                                title="View"
                                className={ROW_ACTION}
                              >
                                <EyeIcon
                                  width={ROW_ACTION_ICON}
                                  height={ROW_ACTION_ICON}
                                />
                              </Link>
                              {editable && !locked && (
                                <button
                                  type="button"
                                  aria-label={`Remove ${product.title} from the collection`}
                                  title="Remove from collection"
                                  onClick={() => setRemoving(product)}
                                  className={ROW_ACTION_DANGER}
                                >
                                  <TrashIcon
                                    width={ROW_ACTION_ICON}
                                    height={ROW_ACTION_ICON}
                                  />
                                </button>
                              )}
                            </span>
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            )}
          </HighlightQuery>
        )}
      </div>

      {page && page.total > 0 && (
        <div className="inert:opacity-50" inert={locked}>
          <PaginationFooter
            compact
            page={page.page}
            pageSize={table.pageSize}
            sizes={COLLECTION_PRODUCT_PAGE_SIZES}
            total={page.total}
            totalPages={page.total_pages}
            onPageChange={(next) => details.setTable({ page: next })}
            onPageSizeChange={(pageSize) => details.setTable({ pageSize })}
          />
        </div>
      )}

      {confirmAdd && (
        <CollectionConfirm
          title={`Add ${picked.length} ${picked.length === 1 ? 'product' : 'products'} to “${collection.title}”?`}
          confirmLabel="Yes, add"
          onClose={() => setConfirmAdd(false)}
          onConfirm={async () => {
            await onSave({ products_add: picked.map((item) => item.id) })
            setConfirmAdd(false)
            setAdding(false)
            setPicked([])
          }}
        >
          <p className="m-0 break-words">{picked.map((item) => item.title).join(', ')}</p>
          <p className="text-text-muted m-0">
            These changes will also be made in Shopify.
          </p>
        </CollectionConfirm>
      )}
      {removing && (
        <CollectionConfirm
          title={`Remove “${removing.title}” from “${collection.title}”?`}
          confirmLabel="Remove"
          danger
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await onSave({ products_remove: [removing.id] })
            setRemoving(null)
          }}
        >
          <p className="m-0">
            The product stays in the store; it is only taken out of this collection. These
            changes will also be made in Shopify.
          </p>
        </CollectionConfirm>
      )}
      {page === null && details.productsPending && (
        <FormMessage tone="info">Loading products…</FormMessage>
      )}
    </section>
  )
}
