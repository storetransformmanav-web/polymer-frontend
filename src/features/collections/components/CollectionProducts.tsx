import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../../components/ui/Badge.tsx'
import { DETAIL_CARD } from '../../../components/ui/DetailSection.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HighlightQuery, Highlight } from '../../../components/ui/Highlight.tsx'
import {
  AlertTriangleIcon,
  ArrowUpDownIcon,
  EyeIcon,
  GridIcon,
  ListIcon,
  RefreshIcon,
  SpinnerIcon,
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
import type {
  CollectionDetail,
  CollectionProduct,
  CollectionProductSort,
} from '../../../lib/api/endpoints.ts'
import { formatPrice } from '../../../lib/format.ts'
import type {
  CollectionProductsState,
  useCollectionDetails,
} from '../hooks/useCollections.ts'
import { isSmart } from '../utils/collectionDraft.ts'
import { useProductsView } from '../hooks/useProductsView.ts'
import { useDragOrder } from '../hooks/useDragOrder.ts'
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

const VIEWS = [
  { id: 'grid', label: 'Grid view', icon: GridIcon },
  { id: 'list', label: 'List view', icon: ListIcon },
] as const

const TH =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-2.5 align-middle text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase'
const TD = 'px-3 py-2 align-middle whitespace-nowrap'

const statusTone = (status: string | null | undefined) => {
  const value = (status ?? '').toUpperCase()
  return value === 'ACTIVE' ? 'success' : value === 'ARCHIVED' ? 'danger' : 'neutral'
}

function priceOf(product: CollectionProduct, currency: string | null | undefined) {
  const min = formatPrice(product.price_min, currency)
  const max = formatPrice(product.price_max, currency)
  return max !== '—' && max !== min ? `${min} – ${max}` : min
}

type Details = ReturnType<typeof useCollectionDetails>

/**
 * The **Products** tab: one page at a time (`products_page`; the next pages, a search or a sort
 * come from `GET /collections/{id}/products`), searchable by title or SKU and sortable, shown as a
 * **grid** of small pictures or a **list** (the table). In the collection's own order, someone who
 * may manage products can **drag** a product to another place (or use the arrow keys on its
 * handle): one move, one request. A manual
 * collection can take products in (**Add products** — those already in it are hidden) and give
 * them up (the bin on a row), each after a question; an automated one is filled by its conditions.
 */
export function CollectionProducts({
  collection,
  details,
  canManage,
  onSave,
}: {
  collection: CollectionDetail
  details: Details
  canManage: boolean
  /** Sends `products_add` / `products_remove`; resolves with the backend's message. */
  onSave: (change: {
    products_add?: string[]
    products_remove?: string[]
  }) => Promise<void>
}) {
  const manual = !isSmart(collection.collection_type)
  const editable = manual && canManage && collection.editable !== false
  const table = details.table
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
  const [outcome, setOutcome] = useState<{
    tone: 'success' | 'error'
    text: string
  } | null>(null)
  const dragging = canManage && Boolean(details.canDrag)
  const drag = useDragOrder(dragging, (from, to) => {
    setOutcome(null)
    void run(details.moveProduct(from, to))
  })

  /** Shows what a move or a refresh ended with (the backend's own message). */
  async function run(action: Promise<string | null>) {
    try {
      const message = await action
      if (message) setOutcome({ tone: 'success', text: message })
    } catch (error) {
      setOutcome({ tone: 'error', text: toUserMessage(error) })
    }
  }

  const note = !canManage
    ? null
    : details.isMoving
      ? { warn: false, text: 'Saving the new order…' }
      : !details.inCollectionOrder
        ? {
            warn: false,
            text: 'To drag, clear the search and sort by Collection order, ascending.',
          }
        : collection.sort_order !== 'MANUAL'
          ? { warn: true, text: 'Dragging switches this collection to Manual order.' }
          : null

  return (
    <section
      className={`${DETAIL_CARD} flex flex-col overflow-hidden`}
      aria-label="Products"
    >
      <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:flex-wrap lg:items-end">
        <label className="border-border bg-surface focus-within:border-accent flex h-10 min-w-0 items-center gap-2 rounded-lg border px-3 lg:min-w-[16rem] lg:flex-1">
          <SearchIcon width={16} height={16} className="text-text-muted shrink-0" />
          <span className="sr-only">Search the collection’s products</span>
          <input
            type="search"
            value={search}
            maxLength={200}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by product title or SKU…"
            className="text-text placeholder:text-text-muted min-w-0 flex-1 border-none bg-transparent text-[0.85rem] outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearch('')}
              className="text-text-muted hover:text-text cursor-pointer border-none bg-transparent p-0.5"
            >
              <XIcon width={14} height={14} />
            </button>
          )}
        </label>
        <div className="grid grid-cols-2 gap-3 sm:w-[24rem]">
          <SelectField
            compact
            id="collection-products-sort"
            label="Sort by"
            icon={ArrowUpDownIcon}
            value={table.sort}
            options={SORT_OPTIONS}
            onChange={(sort) => details.setTable({ sort: sort as CollectionProductSort })}
          />
          <SelectField
            compact
            id="collection-products-order"
            label="Order"
            icon={ArrowUpDownIcon}
            value={table.order}
            options={ORDER_OPTIONS}
            onChange={(order) =>
              details.setTable({ order: order as CollectionProductsState['order'] })
            }
          />
        </div>
        <div
          role="tablist"
          aria-label="Product view"
          className="border-border flex h-10 shrink-0 self-start overflow-hidden rounded-lg border lg:self-auto"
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
              className={`inline-flex w-11 cursor-pointer items-center justify-center border-none transition-colors ${
                view === item.id
                  ? 'bg-accent text-accent-contrast'
                  : 'bg-bg text-text-muted hover:text-text'
              }`}
            >
              <item.icon width={17} height={17} />
            </button>
          ))}
        </div>
        {canManage && (
          <button
            type="button"
            className={SECONDARY_BUTTON}
            disabled={details.isRefreshing || details.isMoving}
            title="Read the collection and its order from Shopify again"
            onClick={() => {
              setOutcome(null)
              void run(details.refreshFromShopify())
            }}
          >
            {details.isRefreshing ? (
              <SpinnerIcon width={16} height={16} className="animate-spin" />
            ) : (
              <RefreshIcon width={16} height={16} />
            )}
            {details.isRefreshing ? 'Refreshing…' : 'Refresh from Shopify'}
          </button>
        )}
        {editable && (
          <button
            type="button"
            className={adding ? SECONDARY_BUTTON : PRIMARY_BUTTON}
            aria-expanded={adding}
            onClick={() => {
              setAdding(!adding)
              setPicked([])
            }}
          >
            {adding ? (
              <XIcon width={16} height={16} />
            ) : (
              <PlusIcon width={16} height={16} />
            )}
            {adding ? 'Close' : 'Add products'}
          </button>
        )}
      </div>

      {adding && editable && (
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
        <p
          className={`border-border m-0 border-t px-4 py-2.5 text-[0.8rem] sm:px-5 ${
            note.warn ? 'bg-warning-bg text-text' : 'text-text-muted'
          }`}
        >
          {note.text}
        </p>
      )}
      {outcome && (
        <div className="border-border border-t px-4 py-2.5 sm:px-5">
          <FormMessage tone={outcome.tone}>{outcome.text}</FormMessage>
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
        ) : !details.productsPending && details.products.length === 0 ? (
          <Message>
            <ProductsIcon width={28} height={28} />
            <p>
              {table.search.trim()
                ? 'No product in this collection matches your search.'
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
                pending={details.productsPending}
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
                <tbody>
                  {details.productsPending
                    ? Array.from({ length: 6 }, (_, row) => (
                        <tr
                          key={row}
                          aria-hidden="true"
                          className="border-border border-b"
                        >
                          {Array.from({ length: 7 }, (_, cell) => (
                            <td key={cell} className={TD}>
                              <div className="bg-border/70 h-4 w-full max-w-24 animate-pulse rounded" />
                            </td>
                          ))}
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
                              {editable && (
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
        <PaginationFooter
          compact
          page={page.page}
          pageSize={table.pageSize}
          total={page.total}
          totalPages={page.total_pages}
          onPageChange={(next) => details.setTable({ page: next })}
          onPageSizeChange={(pageSize) => details.setTable({ pageSize })}
        />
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
