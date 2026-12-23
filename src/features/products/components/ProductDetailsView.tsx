import { useState } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
import { DetailsHeader, HeaderChip } from '../../../components/ui/DetailsHeader.tsx'
import {
  AlertTriangleIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  ExternalLinkIcon,
  StoreIcon,
  TagIcon,
  UsersIcon,
  XCircleIcon,
} from '../../../components/ui/icons.tsx'
import type { ProductDetail, ProductEditStatus } from '../../../lib/api/endpoints.ts'
import { useLocalMediaSync } from '../hooks/useLocalMedia.ts'
import { usePendingMediaSync } from '../hooks/usePendingMedia.ts'
import { useProductDetails } from '../hooks/useProductDetails.ts'
import { useProductStatusChange } from '../hooks/useProductStatusChange.ts'
import type { SavedHandler } from '../hooks/useSectionEdit.ts'
import { ConfirmUpdateDialog } from './ConfirmUpdateDialog.tsx'
import { ProductTitleEdit } from './InlineEdits.tsx'
import { ProductStatusSelect } from './ProductStatusSelect.tsx'
import { ProductSyncStatus } from './ProductSyncStatus.tsx'
import {
  formatPriceRange,
  formatRange,
  statusLabel,
  statusTone,
} from '../utils/format.ts'
import {
  InventoryPanel,
  MediaPanel,
  MetafieldsPanel,
  OverviewPanel,
  SeoPanel,
  VariantsPanel,
} from './ProductDetailPanels.tsx'
import { productStock } from '../utils/stock.ts'
import {
  productCreatedAt,
  productCreatedBy,
  productLastUpdatedAt,
  shopifyAdminProductUrl,
} from '../utils/format.ts'
import { formatDateTimeAmPm } from '../../../lib/format.ts'
import { ProductImage } from './ProductImage.tsx'
import { LockAccessPanel } from './LockAccessPanel.tsx'
import { ProductActivityPanel } from './ProductActivityPanel.tsx'
import { ProductSalesPanel } from './ProductSalesPanel.tsx'
import { ProductNotesPanel } from './ProductNotesPanel.tsx'
import { ProductSuppliersPanel } from './ProductSuppliersPanel.tsx'
import { ProductOperationsPanel } from './ProductOperationsPanel.tsx'
import { useAccess } from '../../../hooks/useAccess.ts'
import { DetailSkeleton as PanelSkeleton } from '../../../components/ui/DetailSection.tsx'

const TAB_IDS = [
  'overview',
  'variants',
  'inventory',
  'media',
  'seo',
  'metafields',
  'lock',
  'operations',
  'suppliers',
  'notes',
  'sales',
  'activity',
] as const

type TabId = (typeof TAB_IDS)[number]

interface ProductDetailsViewProps {
  id: string
  onBack: () => void
  /** What the back button says; "Back to list" by default. */
  backLabel?: string
  /** Called after any section of this product is saved in place (the page shows the notice). */
  onSaved?: SavedHandler
  /**
   * The push status reported by the last edit saved here, or null if this
   * product wasn't edited this session. While set, the header tracks whether
   * the edit reached the store.
   */
  savedStatus?: string | null
  /** The tab to open on (a page that keeps it in its address); Overview when unknown. */
  initialTab?: string | null
  onTabChange?: (tab: string) => void
}

/**
 * A product's full details, shown in place of the list (same page, no
 * overlay). The header draws straight from the list row while the full
 * record loads, so nothing waits on the network when you come from the
 * list.
 */
export function ProductDetailsView({
  id,
  onBack,
  backLabel = 'Back to list',
  onSaved,
  savedStatus = null,
  initialTab,
  onTabChange,
}: ProductDetailsViewProps) {
  const details = useProductDetails(id)
  const { canManage } = useAccess('products')
  const { product, preview } = details
  // Pictures just chosen from the computer wait here for the store's copies (see useLocalMedia).
  useLocalMediaSync(product)
  // Files the store is still processing (also remembered across a page refresh) are looked for
  // on whichever tab is open, not only on the Media tab.
  usePendingMediaSync(product)
  const [tab, setTab] = useState<TabId>(
    () => TAB_IDS.find((known) => known === initialTab) ?? 'overview',
  )
  // The Edit Variants page replaces the tab strip while it is open (it has its own strip).
  const [editingVariants, setEditingVariants] = useState(false)
  // The status picked in the header, waiting for "Yes, update" (it is also changed in Shopify).
  const statusChange = useProductStatusChange()
  const [askedStatus, setAskedStatus] = useState<ProductEditStatus | null>(null)

  async function changeStatus(current: ProductDetail, next: ProductEditStatus) {
    setAskedStatus(null)
    const result = await statusChange.change(current, next)
    if (result) onSaved?.(result, current, { status: next })
  }

  // The push history needs the product's store, known from the list row or the loaded record.
  const shop = product?.shop?.key ?? preview?.shop?.key

  const title = product?.title ?? preview?.title ?? 'Loading product…'
  const status = product?.status ?? preview?.status
  const vendor = product?.vendor ?? preview?.vendor
  // When it was created and last changed (12-hour, AM / PM) and by whom — the full record's,
  // else the list row's. Each shows only when the backend sent it.
  const stamps = product ?? preview
  // The product's page in the Shopify admin (null — so no icon — when the store or id is unknown).
  const shopifyAdminUrl = stamps
    ? shopifyAdminProductUrl(stamps.shop, stamps.shopify_id)
    : null
  const createdAt = stamps ? productCreatedAt(stamps) : null
  const createdBy = stamps ? productCreatedBy(stamps) : ''
  const updatedAt = stamps ? productLastUpdatedAt(stamps) : null
  const imageUrl =
    product?.images[0]?.url ?? product?.featured_image_url ?? preview?.image_url ?? null

  // Price and stock come from the full record when it's loaded, otherwise
  // from the list row, so the header is complete the moment the page opens.
  const currency = product?.currency ?? preview?.currency
  const price = product?.price_range
    ? formatRange(product.price_range.min, product.price_range.max, currency)
    : preview
      ? formatPriceRange(preview)
      : '—'
  const compareAt = product?.compare_at_price_range
  // The variants' own stock, so the header moves with an edit made in any tab at once.
  const stock = (product ? productStock(product) : preview?.total_inventory) ?? null

  const inventoryLevels = product?.variants.reduce(
    (sum, variant) => sum + variant.inventory_levels.length,
    0,
  )
  const metafieldCount = product
    ? product.metafields.length +
      product.variants.reduce((sum, variant) => sum + variant.metafields.length, 0)
    : 0

  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'variants', label: 'Variants', count: product?.variants.length },
    { id: 'inventory', label: 'Inventory', count: inventoryLevels },
    { id: 'media', label: 'Media', count: product?.images.length },
    { id: 'seo', label: 'SEO & Online' },
    // Always there, even with none yet, so a first metafield can be added.
    { id: 'metafields', label: 'Metafields', count: metafieldCount || undefined },
    // Who can open the product when it is locked (the same data as Lock Management).
    { id: 'lock', label: 'Lock Access' },
    // Sage stock per variant and the deliveries on order.
    { id: 'operations', label: 'Stock & deliveries' },
    // Who supplies each variant and what it costs.
    { id: 'suppliers', label: 'Suppliers & costs' },
    // Internal notes for staff, pinned first then newest.
    { id: 'notes', label: 'Notes' },
    // What it sold in a period: totals, trend, variants and top customers.
    { id: 'sales', label: 'Sales History' },
    // Everything recorded for the product: what changed, before / after, who and where.
    { id: 'activity', label: 'Activity' },
  ]

  if (details.error) {
    return (
      <section className="border-border bg-bg flex flex-col items-center gap-3 rounded-2xl border px-4 py-16 text-center">
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="font-semibold">Couldn&apos;t load this product</p>
          <p className="text-text-muted text-[0.9rem]">{details.error}</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={details.retry}
            className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={onBack}
            className="border-border bg-bg text-text-muted hover:text-text cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold transition-colors"
          >
            {backLabel}
          </button>
        </div>
      </section>
    )
  }

  return (
    <article
      className={`border-border bg-bg overflow-hidden rounded-2xl border ${
        tab === 'activity' ? 'lg:flex lg:h-full lg:flex-col' : ''
      }`}
    >
      <DetailsHeader
        visual={<ProductImage src={imageUrl} alt="" productId={id} />}
        title={
          /* Double-click the loaded product's title to rename it (no pencil). */
          product ? <ProductTitleEdit product={product} onSaved={onSaved} /> : title
        }
        status={
          <>
            {status &&
              (product ? (
                <ProductStatusSelect
                  title={product.title}
                  value={statusChange.pending[id] ?? status}
                  saving={id in statusChange.pending}
                  error={statusChange.errors[id]}
                  onChange={(next) => {
                    if (next !== status.toUpperCase()) setAskedStatus(next)
                  }}
                />
              ) : (
                <Badge tone={statusTone(status)}>
                  <span
                    aria-hidden="true"
                    className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-current"
                  />
                  {statusLabel(status)}
                </Badge>
              ))}
            {details.isRefreshing && (
              <span className="text-text-muted text-[0.72rem]" role="status">
                Updating…
              </span>
            )}
            {savedStatus !== null && (
              <ProductSyncStatus id={id} shop={shop} initialStatus={savedStatus} />
            )}
          </>
        }
        chips={
          <>
            <HeaderChip
              icon={
                status && stock !== null && stock <= 0 ? XCircleIcon : CheckCircleIcon
              }
              label="Total stock"
            >
              {stock === null ? (
                <span className="text-text-muted">—</span>
              ) : stock <= 0 ? (
                <span className="text-danger font-semibold">Out of stock</span>
              ) : (
                <>
                  <span className="font-semibold">{stock.toLocaleString('en-GB')}</span>{' '}
                  <span className="text-text-muted">in stock</span>
                </>
              )}
            </HeaderChip>
            <HeaderChip icon={TagIcon} label="Price">
              <span className="font-semibold">{price}</span>
              {compareAt?.min && (
                <span className="text-text-muted ml-2 text-[0.78rem] whitespace-nowrap">
                  <span className="sr-only">Compare at </span>
                  <span className="line-through">
                    {formatRange(compareAt.min, compareAt.max, currency)}
                  </span>
                </span>
              )}
            </HeaderChip>
            {vendor && (
              <HeaderChip icon={StoreIcon} label="Vendor">
                <span aria-hidden="true" className="text-text-muted">
                  Vendor:
                </span>{' '}
                {vendor}
              </HeaderChip>
            )}
            {createdAt && (
              <HeaderChip icon={CalendarIcon} label="Created at">
                <span aria-hidden="true" className="text-text-muted">
                  Created at:
                </span>{' '}
                {formatDateTimeAmPm(createdAt)}
              </HeaderChip>
            )}
            {createdBy && (
              <HeaderChip icon={UsersIcon} label="Created by">
                <span aria-hidden="true" className="text-text-muted">
                  Created by:
                </span>{' '}
                {createdBy}
              </HeaderChip>
            )}
            {updatedAt && (
              <HeaderChip icon={ClockIcon} label="Last updated at">
                <span aria-hidden="true" className="text-text-muted">
                  Last updated at:
                </span>{' '}
                {formatDateTimeAmPm(updatedAt)}
              </HeaderChip>
            )}
            {shopifyAdminUrl && (
              <a
                href={shopifyAdminUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open the details page in Shopify"
                title="Open the details page in Shopify"
                className="border-border bg-bg text-text-muted hover:border-accent hover:text-accent focus-visible:outline-accent inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline-2"
              >
                <ExternalLinkIcon width={15} height={15} />
              </a>
            )}
          </>
        }
        onBack={onBack}
        backLabel={backLabel}
      />

      {!editingVariants && (
        <div
          role="tablist"
          aria-label="Product sections"
          className="border-border flex [scrollbar-width:none] gap-1 overflow-x-auto border-y px-2 sm:px-4 [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((item) => {
            const selected = item.id === tab
            return (
              <button
                key={item.id}
                id={`product-tab-${item.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls="product-tabpanel"
                onClick={() => {
                  setTab(item.id)
                  onTabChange?.(item.id)
                }}
                className={`-mb-px flex shrink-0 cursor-pointer items-center gap-2 border-0 border-b-2 bg-transparent px-3 py-3 text-[0.85rem] font-semibold whitespace-nowrap transition-colors ${
                  selected
                    ? 'border-accent text-text'
                    : 'text-text-muted hover:text-text border-transparent'
                }`}
              >
                {item.id === 'metafields' ||
                item.id === 'operations' ||
                item.id === 'suppliers' ? (
                  <span className="flex flex-col items-start leading-tight">
                    {item.label}
                    {(item.id === 'operations' || item.id === 'suppliers') && (
                      <span className="text-danger text-[0.65rem] font-normal">
                        In progress
                      </span>
                    )}
                  </span>
                ) : (
                  item.label
                )}
                {item.count !== undefined && (
                  <span className="bg-surface text-text-muted border-border rounded-full border px-1.5 py-0.5 text-[0.68rem] font-bold">
                    {item.count}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}

      <div
        id="product-tabpanel"
        role="tabpanel"
        aria-labelledby={`product-tab-${tab}`}
        className={`bg-surface p-3 sm:p-5 ${editingVariants ? 'border-border border-t' : ''} ${
          tab === 'activity' ? 'lg:flex lg:min-h-0 lg:flex-1 lg:flex-col' : ''
        }`}
      >
        {tab === 'overview' && (
          <OverviewPanel product={product} preview={preview} onSaved={onSaved} />
        )}
        {tab !== 'overview' && !product && <PanelSkeleton />}
        {product && tab === 'variants' && (
          <VariantsPanel
            product={product}
            onSaved={onSaved}
            onEditingChange={setEditingVariants}
          />
        )}
        {product && tab === 'inventory' && (
          <InventoryPanel product={product} onSaved={onSaved} />
        )}
        {product && tab === 'media' && <MediaPanel product={product} onSaved={onSaved} />}
        {product && tab === 'seo' && <SeoPanel product={product} onSaved={onSaved} />}
        {product && tab === 'metafields' && (
          <MetafieldsPanel product={product} onSaved={onSaved} />
        )}
        {product && tab === 'lock' && <LockAccessPanel product={product} />}
        {product && tab === 'operations' && (
          <ProductOperationsPanel
            key={product.id}
            productId={product.id}
            shop={shop ?? undefined}
            canManage={canManage}
          />
        )}
        {product && tab === 'suppliers' && (
          <ProductSuppliersPanel
            key={product.id}
            productId={product.id}
            shop={shop ?? undefined}
            canManage={canManage}
          />
        )}
        {product && tab === 'notes' && (
          <ProductNotesPanel
            key={product.id}
            productId={product.id}
            shop={shop ?? undefined}
            canManage={canManage}
          />
        )}
        {product && tab === 'sales' && (
          <ProductSalesPanel
            key={product.id}
            productId={product.id}
            shop={shop ?? undefined}
          />
        )}
        {product && tab === 'activity' && (
          <ProductActivityPanel
            key={product.id}
            productId={product.id}
            shop={shop ?? undefined}
            canManage={canManage}
          />
        )}
      </div>

      {askedStatus && product && (
        <ConfirmUpdateDialog
          title={`Change “${product.title}” to ${statusLabel(askedStatus)}?`}
          onConfirm={() => void changeStatus(product, askedStatus)}
          onCancel={() => setAskedStatus(null)}
        />
      )}
    </article>
  )
}
