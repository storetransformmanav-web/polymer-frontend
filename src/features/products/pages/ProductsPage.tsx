import { CustomerDetailsView } from '../../customers/index.ts'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ColumnsMenu } from '../../../components/ui/ColumnsMenu.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import type {
  AccessLock,
  ProductCreateResult,
  ProductDetail,
  ProductEditStatus,
  ProductListItem,
  ProductUpdateBody,
  ProductWriteResult,
  ProductDeleteMode,
} from '../../../lib/api/endpoints.ts'
import { BulkEditView } from '../components/BulkEditView.tsx'
import { ConfirmUpdateDialog } from '../components/ConfirmUpdateDialog.tsx'
import { preloadRichTextEditor } from '../../../components/ui/richTextEditorChunk.ts'
import { ProductCreateView } from '../components/ProductCreateView.tsx'
import { ProductDeleteDialog } from '../components/ProductDeleteDialog.tsx'
import { ProductDetailsView } from '../components/ProductDetailsView.tsx'
import { ProductLockView } from '../components/ProductLockView.tsx'
import { ProductQuickView } from '../components/ProductQuickView.tsx'
import { ProductTabsBar } from '../components/ProductTabsBar.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import {
  ProductsBulkActions,
  ProductsSelectionNote,
} from '../components/ProductsBulkBar.tsx'
import { ProductsExport } from '../components/ProductsExport.tsx'
import { ProductsImport } from '../components/ProductsImport.tsx'
import { ProductsList } from '../components/ProductsList.tsx'
import { ConfirmCancelDialog } from '../../../components/ui/ConfirmCancelDialog.tsx'
import { ProductsKpis } from '../components/ProductsKpis.tsx'
import { ProductsToolbar } from '../components/ProductsToolbar.tsx'
import { usePrefetchDetails, type BulkSavedItem } from '../hooks/useBulkEdit.ts'
import type { NewCollectionsOutcome } from '../hooks/useCreateProduct.ts'
import { useProductColumns } from '../hooks/useProductColumns.ts'
import { useProductStatusChange } from '../hooks/useProductStatusChange.ts'
import { useProductTabs } from '../hooks/useProductTabs.ts'
import { useRefreshProductList } from '../hooks/useRefreshProductList.ts'
import { PRODUCT_COLUMNS } from '../utils/columns.ts'
import { lockPagePath, statusLabel } from '../utils/format.ts'
import { useProducts } from '../hooks/useProducts.ts'
import { useStockSummary } from '../hooks/useStockSummary.ts'
import { isPageHidden } from '../../../lib/polling.ts'

/** How long the products just saved from the bulk editor stay highlighted in the list. */
const UPDATED_HIGHLIGHT_MS = 10_000

/**
 * How often, and for how long, to look for the image of a just-created product:
 * every 4 s at first; after 40 s say it is taking long and look every 16 s; stop at 10 min.
 */
const IMAGE_POLL_MS = 4000
const IMAGE_GIVE_UP_MS = 40_000
const IMAGE_SLOW_POLL_MS = 16_000
const IMAGE_STOP_MS = 10 * 60_000

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`

/** What to add to the "created" line about the new collections typed in the form. */
function collectionNote(outcome: NewCollectionsOutcome | undefined): string {
  if (!outcome) return ''
  const quoted = (titles: string[]) => titles.map((title) => `“${title}”`).join(', ')
  const made = outcome.created.length
    ? ` New ${outcome.created.length === 1 ? 'collection' : 'collections'} ${quoted(outcome.created)} created with it.`
    : ''
  const failed = outcome.failed
    .map(
      (item) =>
        ` The collection “${item.title}” could not be created: ${item.message} Add it from the product's page.`,
    )
    .join('')
  return made + failed
}

const LIST_PATH = '/products'
// An open product / the bulk editor / the create form scroll inside the page (from `lg` up the
// page itself does not scroll — see `fillHeight` in navigation.ts).
/** The most lock tabs kept open beside the products' (the oldest is dropped). */
const MAX_LOCK_TABS = 10

const SCROLL_VIEW = 'relative lg:min-h-0 lg:flex-1 lg:overflow-y-auto'
const detailsPath = (id: string) => `${LIST_PATH}/${encodeURIComponent(id)}`
// The "Add product" form is a tab of its own, at /products/new (no product has that id).
const CREATE_PATH = `${LIST_PATH}/new`

/**
 * Products: the catalogue list at `/products`, and one product's details at
 * `/products/:id` — both rendered here, in the same page. Opening a product
 * adds a tab to the strip above; the list stays mounted (just hidden) while
 * you're in a product, so coming back keeps your scroll, filters and page.
 *
 * Data comes from the Redux cache (see productsSlice.ts), which is what
 * makes switching feel instant.
 */
export function ProductsPage() {
  const products = useProducts()
  // Which columns the table shows (the Columns menu), remembered on this browser.
  const columnChoice = useProductColumns()
  const tabs = useProductTabs()
  const navigate = useNavigate()
  const { '*': splat } = useParams()
  const { filters, data } = products
  // The cards' figures (the stock figures and the total): they do not change when a stock
  // card is pressed.
  const stockFigures = useStockSummary(filters, data)
  // The order figures (`total_orders`, `selling_summary`) are null for a user with no access to
  // orders: the Orders column and the Selling level filter are then left out.
  const ordersAccess = Boolean(
    data?.selling_summary ||
    data?.items.some((item) => typeof item.total_orders === 'number'),
  )
  const tableColumns = ordersAccess
    ? columnChoice.columns
    : columnChoice.columns.filter((column) => column.id !== 'orders')
  const menuConfig = ordersAccess
    ? columnChoice.config
    : {
        order: columnChoice.config.order.filter((id) => id !== 'orders'),
        visible: columnChoice.config.visible.filter((id) => id !== 'orders'),
      }
  // The product whose quick-view side panel is open (opened from a row's image).
  const [quickView, setQuickView] = useState<ProductListItem | null>(null)
  const closeQuickView = useCallback(() => setQuickView(null), [])
  // The locks opened from the lock icon beside a product's name: a tab each in the strip above
  // (next to the products'), and the one being looked at takes the list's place inside this page,
  // as a product's details do.
  const [lockTabs, setLockTabs] = useState<AccessLock[]>([])
  const [activeLockId, setActiveLockId] = useState<string | null>(null)
  const lockView = lockTabs.find((lock) => lock.product_id === activeLockId) ?? null
  const closeLockView = useCallback(() => setActiveLockId(null), [])
  const openLock = useCallback((lock: AccessLock) => {
    setLockTabs((current) =>
      current.some((tab) => tab.product_id === lock.product_id)
        ? current.map((tab) => (tab.product_id === lock.product_id ? lock : tab))
        : [...current, lock].slice(-MAX_LOCK_TABS),
    )
    setActiveLockId(lock.product_id)
  }, [])
  function closeLockTab(id: string) {
    setLockTabs((current) => current.filter((tab) => tab.product_id !== id))
    setActiveLockId((current) => (current === id ? null : current))
  }
  // The customers opened from a product's Sales History: a tab each in the same strip, and the one
  // being looked at takes the list's place (the product's page is left, its tab stays).
  const [customerTabs, setCustomerTabs] = useState<
    { id: string; name: string; from: string | null }[]
  >([])
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null)
  const customerView = activeCustomerId
    ? (customerTabs.find((tab) => tab.id === activeCustomerId) ?? null)
    : null
  const openCustomer = useCallback(
    (customer: { id: string; name: string; from: string | null }) => {
      setCustomerTabs((current) =>
        current.some((tab) => tab.id === customer.id)
          ? current.map((tab) => (tab.id === customer.id ? customer : tab))
          : [...current, customer].slice(-MAX_LOCK_TABS),
      )
      setActiveCustomerId(customer.id)
      setActiveLockId(null)
      navigate(LIST_PATH)
    },
    [navigate],
  )
  // Leaving a customer goes back to the product they were opened from (on its Sales History
  // tab), or to the list when that product's tab is gone or it was opened some other way.
  const [resumeSalesFor, setResumeSalesFor] = useState<string | null>(null)
  function leaveCustomer(from: string | null) {
    setActiveCustomerId(null)
    if (from && tabs.tabs.some((tab) => tab.id === from)) {
      setResumeSalesFor(from)
      navigate(detailsPath(from))
    }
  }
  function closeCustomerTab(id: string) {
    const customer = customerTabs.find((tab) => tab.id === id)
    setCustomerTabs((current) => current.filter((tab) => tab.id !== id))
    if (activeCustomerId === id && !activeId) leaveCustomer(customer?.from ?? null)
  }
  // Products edited this session → the push status their save reported (so the
  // details header can track whether the edit reached the store).
  const [savedStatus, setSavedStatus] = useState<Record<string, string>>({})
  const [noticeState, setNoticeState] = useState<{
    text: string
    tone: 'success' | 'info'
  } | null>(null)
  const setNotice = useCallback(
    (text: string | null) => setNoticeState(text ? { text, tone: 'success' } : null),
    [],
  )
  // Ticked rows (by id) and the products open in the bulk editor, if it is open.
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set())
  const [bulkItems, setBulkItems] = useState<ProductListItem[] | null>(null)
  // Products just saved from the bulk editor (highlighted in the list for a moment).
  const [updatedIds, setUpdatedIds] = useState<ReadonlySet<string>>(() => new Set())
  // The "Add product" form is open (as a tab), and whether it holds anything typed.
  const [creating, setCreating] = useState(false)
  const [createDirty, setCreateDirty] = useState(false)
  const prefetchMany = usePrefetchDetails()
  const status = useProductStatusChange()
  // Only rows on the page being shown count as selected (and get edited).
  const selectedItems = products.items.filter((item) => selected.has(item.id))

  function toggleSelected(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function togglePage(checked: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      for (const item of products.items) {
        if (checked) next.add(item.id)
        else next.delete(item.id)
      }
      return next
    })
  }

  // Clear All: the filters back to their defaults and any ticked rows unticked. The columns are not
  // touched — they are managed only from the Columns menu.
  function clearAll() {
    products.resetFilters()
    setSelected(new Set())
  }

  function openBulk(items: ProductListItem[]) {
    if (items.length === 0) return
    setNotice(null)
    setQuickView(null)
    setBulkItems(items)
  }

  function openCreate() {
    setNotice(null)
    setQuickView(null)
    setCreating(true)
    navigate(CREATE_PATH)
  }

  // Closes the form for good (created, backed out of, or its tab closed) and leaves its tab.
  function closeCreate() {
    setCreating(false)
    setCreateDirty(false)
    if (creatingRoute) navigate(LIST_PATH)
  }

  // Asks before throwing away what was typed (the form's own Back asks the same); `then` runs
  // once the form is closed, whether it was asked or not.
  const [discardAsk, setDiscardAsk] = useState<{ then?: () => void } | null>(null)
  function discardCreate(then?: () => void) {
    if (createDirty) {
      setDiscardAsk({ then })
      return
    }
    closeCreate()
    then?.()
  }

  function handleCreated(
    result: ProductCreateResult,
    info: {
      previewUrl: string | null
      uploadedFiles?: number
      collections?: NewCollectionsOutcome
    },
  ) {
    closeCreate()
    // What the store made, as it reports it (the counts are of what it accepted).
    const made = [
      result.variants > 0 ? plural(result.variants, 'variant') : '',
      result.media > 0 ? plural(result.media, 'file') : '',
    ].filter(Boolean)
    setNotice(
      `Created “${result.title}”${made.length ? ` with ${made.join(' and ')}` : ''}. ${result.message || 'It is in your store and in the list below.'}${
        info.previewUrl ? ' Its image is being downloaded by the store.' : ''
      }${info.uploadedFiles ? ` ${plural(info.uploadedFiles, 'file')} ${info.uploadedFiles === 1 ? 'is' : 'are'} uploading in the background — they show in the product as soon as you open it.` : ''}${collectionNote(info.collections)}`,
    )
    if (info.previewUrl) {
      setAwaitingImage({
        id: result.product_id,
        title: result.title,
        previewUrl: info.previewUrl,
      })
    }
  }

  function handleBulkSaved(saved: BulkSavedItem[]) {
    // Their rows in the list are highlighted for a few seconds (see the effect below).
    setUpdatedIds(new Set(saved.map((item) => item.product.id)))
    setSavedStatus((current) => ({
      ...current,
      ...Object.fromEntries(
        saved.map((item) => [item.product.id, item.result.sync_status]),
      ),
    }))
  }

  // The highlight on just-saved products fades after a few seconds.
  useEffect(() => {
    if (updatedIds.size === 0) return undefined
    const timer = window.setTimeout(() => setUpdatedIds(new Set()), UPDATED_HIGHLIGHT_MS)
    return () => window.clearTimeout(timer)
  }, [updatedIds])

  useEffect(() => {
    if (!noticeState) return undefined
    // A warning that needs reading and acting on stays longer than a confirmation.
    const timer = window.setTimeout(
      () => setNotice(null),
      noticeState.tone === 'info' ? 25_000 : 8000,
    )
    return () => window.clearTimeout(timer)
  }, [noticeState, setNotice])

  // A product created with an image: the store downloads the file first, so the list
  // is re-read every few seconds until the product's own image shows up (or we give up).
  const refreshList = useRefreshProductList()
  const [awaitingImage, setAwaitingImage] = useState<{
    id: string
    title: string
    previewUrl: string
  } | null>(null)
  const awaitedRow = awaitingImage
    ? products.items.find((item) => item.id === awaitingImage.id)
    : undefined
  // The row has an image that is not just the address that was typed in: it has arrived.
  if (
    awaitingImage &&
    awaitedRow?.image_url &&
    awaitedRow.image_url !== awaitingImage.previewUrl
  ) {
    setAwaitingImage(null)
  }
  useEffect(() => {
    if (!awaitingImage) return undefined
    const startedAt = Date.now()
    let ticks = 0
    const poll = window.setInterval(() => {
      const age = Date.now() - startedAt
      if (age > IMAGE_STOP_MS) {
        setAwaitingImage(null)
        return
      }
      // In a background tab, wait: it looks again once someone is there.
      if (isPageHidden()) return
      ticks += 1
      // Once it is taking long, look less often (every fourth time).
      if (age > IMAGE_GIVE_UP_MS && ticks % (IMAGE_SLOW_POLL_MS / IMAGE_POLL_MS) !== 0) {
        return
      }
      refreshList(false)
    }, IMAGE_POLL_MS)
    // The picture on the row stays (the slice keeps it) while this keeps looking.
    const slow = window.setTimeout(() => {
      setNoticeState({
        tone: 'info',
        text: `“${awaitingImage.title}” was created, but its image hasn't arrived yet. The store needs a direct, public link to an image file — it keeps checking, and if it never appears, add the image again from the product's Media tab.`,
      })
    }, IMAGE_GIVE_UP_MS)
    return () => {
      window.clearInterval(poll)
      window.clearTimeout(slow)
    }
  }, [awaitingImage, refreshList])

  // The product a row's trash button asked to delete (the dialog confirms how).
  const [deleting, setDeleting] = useState<ProductListItem | null>(null)
  const closeDelete = useCallback(() => setDeleting(null), [])

  function askDelete(product: ProductListItem) {
    setNotice(null)
    setQuickView(null)
    setDeleting(product)
  }

  function handleDeleted(
    product: ProductListItem,
    result: ProductWriteResult,
    mode: ProductDeleteMode,
  ) {
    setDeleting(null)
    // What happened, in the backend's own words.
    setNotice(
      `“${product.title}”: ${
        result.message || (mode === 'delete' ? 'Product deleted.' : 'Product archived.')
      }`,
    )
  }

  // A status picked in the list, waiting for "Yes, update" (it is also changed in Shopify).
  const [statusChange, setStatusChange] = useState<{
    product: ProductListItem
    next: ProductEditStatus
  } | null>(null)

  function askStatusChange(product: ProductListItem, next: ProductEditStatus) {
    if (next === product.status?.toUpperCase()) return
    setStatusChange({ product, next })
  }

  async function changeStatus(product: ProductListItem, next: ProductEditStatus) {
    setStatusChange(null)
    if (next === product.status?.toUpperCase()) return
    const result = await status.change(product, next)
    // Track whether the change reached the store, if this product's details are opened.
    if (result) {
      setSavedStatus((current) => ({ ...current, [product.id]: result.sync_status }))
    }
  }

  function handleSaved(
    result: ProductWriteResult,
    product: ProductDetail,
    body: ProductUpdateBody,
  ) {
    setSavedStatus((current) => ({ ...current, [product.id]: result.sync_status }))
    // Name the product as it is now (a rename is part of this very edit).
    setNotice(
      `Saved “${body.title ?? product.title}”. ${result.message || 'It is being sent to the store.'}`,
    )
  }

  // `/products/<id>[/…]` → the product id; `/products` → null (the list).
  const first = splat ? splat.split('/')[0] || null : null
  const creatingRoute = first === 'new'
  const activeId = creatingRoute ? null : first
  // The form is on screen (it stays mounted, with what was typed, while another tab shows).
  const showCreate = creating && creatingRoute

  // /products/new opened directly (a reload, a link) starts the form.
  useEffect(() => {
    if (creatingRoute) setCreating(true)
  }, [creatingRoute])

  function openProduct(product: ProductListItem) {
    setResumeSalesFor(null)
    tabs.openTab({ id: product.id, handle: product.handle, title: product.title })
    navigate(detailsPath(product.id))
  }

  function openFromQuickView(product: ProductListItem) {
    setQuickView(null)
    openProduct(product)
  }

  function closeTab(id: string) {
    const index = tabs.tabs.findIndex((tab) => tab.id === id)
    const neighbour = tabs.tabs[index + 1] ?? tabs.tabs[index - 1]
    tabs.closeTab(id)
    if (id === activeId) navigate(neighbour ? detailsPath(neighbour.id) : LIST_PATH)
  }

  function clearTabs() {
    const clear = () => {
      tabs.clearTabs()
      setLockTabs([])
      setActiveLockId(null)
      setCustomerTabs([])
      setActiveCustomerId(null)
      if (activeId) navigate(LIST_PATH)
    }
    if (creating) discardCreate(clear)
    else clear()
  }

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      {/* The stock figures sit above the product tabs; they belong to the list, so a product,
          the bulk editor and the create form take their place (kept mounted, only hidden). */}
      <div
        className={
          activeId || bulkItems || showCreate || lockView || customerView
            ? 'hidden'
            : undefined
        }
      >
        <ProductsKpis
          summary={stockFigures.summary}
          total={stockFigures.total}
          stock={filters.stock}
          onStock={(stock) => products.setFilters({ stock })}
          changed={filters.changedLast7Days}
          onChanged={(changedLast7Days) => products.setFilters({ changedLast7Days })}
        />
      </div>

      <ProductTabsBar
        tabs={tabs.tabs}
        activeId={activeId}
        draft={creating ? { active: creatingRoute } : null}
        locks={lockTabs.map((lock) => ({
          id: lock.product_id,
          label: lock.title,
          title: lock.handle ?? undefined,
        }))}
        customers={customerTabs.map((customer) => ({
          id: customer.id,
          label: customer.name,
        }))}
        activeCustomerId={activeId ? null : activeCustomerId}
        onSelectCustomer={(id) => {
          setActiveCustomerId(id)
          setActiveLockId(null)
          navigate(LIST_PATH)
        }}
        onCloseCustomer={closeCustomerTab}
        // A product's page wins while one is open; otherwise the lock being looked at.
        activeLockId={activeId ? null : activeLockId}
        onSelectLock={(id) => {
          setActiveLockId(id)
          navigate(LIST_PATH)
        }}
        onCloseLock={closeLockTab}
        onShowList={() => {
          setActiveLockId(null)
          setActiveCustomerId(null)
          navigate(LIST_PATH)
        }}
        onSelect={(id) => {
          setActiveLockId(null)
          setActiveCustomerId(null)
          navigate(detailsPath(id))
        }}
        onSelectDraft={() => {
          setActiveLockId(null)
          setActiveCustomerId(null)
          navigate(CREATE_PATH)
        }}
        onCloseDraft={() => discardCreate()}
        onClose={closeTab}
        onClear={clearTabs}
      />

      {bulkItems && (
        <div className={creatingRoute ? 'hidden' : SCROLL_VIEW}>
          <BulkEditView
            key="bulk-edit"
            items={bulkItems}
            onBack={() => setBulkItems(null)}
            onSaved={handleBulkSaved}
            onAllSaved={setNotice}
          />
        </div>
      )}

      {creating && (
        <div className={showCreate ? SCROLL_VIEW : 'hidden'}>
          <ProductCreateView
            key="create-product"
            onBack={closeCreate}
            onCreated={handleCreated}
            onDirtyChange={setCreateDirty}
          />
        </div>
      )}

      {discardAsk && (
        <ConfirmCancelDialog
          title="Discard this new product?"
          question=""
          detail="What you entered will be lost."
          keepLabel="Keep editing"
          confirmLabel="Yes, discard"
          onConfirm={() => {
            const { then } = discardAsk
            setDiscardAsk(null)
            closeCreate()
            then?.()
          }}
          onKeep={() => setDiscardAsk(null)}
        />
      )}

      {noticeState && (
        <FormMessage tone={noticeState.tone}>{noticeState.text}</FormMessage>
      )}

      {activeId && (
        <div className={SCROLL_VIEW}>
          <ProductDetailsView
            key={`details-${activeId}`}
            id={activeId}
            onBack={() => navigate(LIST_PATH)}
            onSaved={handleSaved}
            savedStatus={savedStatus[activeId] ?? null}
            initialTab={resumeSalesFor === activeId ? 'sales' : undefined}
            onOpenCustomer={(customer) => openCustomer({ ...customer, from: activeId })}
          />
        </div>
      )}

      {/* A product's lock, from the lock icon in the list: in place of the list, laid out like a
          product's page (the list stays mounted, hidden, so Back lands on it as it was). */}
      {lockView && !activeId && (
        <div className={SCROLL_VIEW}>
          <ProductLockView
            key={`lock-view-${lockView.product_id}`}
            lock={lockView}
            onBack={closeLockView}
            onViewProduct={() => {
              const id = lockView.product_id
              setActiveLockId(null)
              navigate(detailsPath(id))
            }}
            onOpenInLocks={() => {
              const to = lockPagePath(lockView.handle ?? lockView.product_id)
              setActiveLockId(null)
              if (to) navigate(to)
            }}
          />
        </div>
      )}

      {/* A customer opened from a product's Sales History: its own tab, in place of the list. */}
      {customerView && !activeId && (
        <div className={SCROLL_VIEW}>
          <CustomerDetailsView
            key={`customer-view-${customerView.id}`}
            id={customerView.id}
            backLabel="Back to list"
            onBack={() => leaveCustomer(customerView.from)}
          />
        </div>
      )}

      {/* Kept mounted but hidden while a product is open (display: none also
          removes it from tab order and screen readers). */}
      <div
        className={
          activeId || bulkItems || showCreate || lockView || customerView
            ? 'hidden'
            : 'flex flex-col gap-4 lg:min-h-0 lg:flex-1'
        }
      >
        {/* Refresh sits in the top bar, right of the clock: it asks for the list again. */}
        <HeaderRefresh
          visible={!activeId && !bulkItems && !showCreate && !lockView && !customerView}
          refreshing={products.isFetching}
          onRefresh={products.retry}
        />

        <ProductsImport
          visible={
            !products.isPending &&
            !products.error &&
            !activeId &&
            !bulkItems &&
            !showCreate &&
            !lockView &&
            !customerView
          }
        />

        <ProductsExport
          items={products.items}
          selected={selectedItems}
          filters={filters}
          total={data?.total ?? 0}
          visible={
            !products.isPending &&
            !products.error &&
            !activeId &&
            !bulkItems &&
            !showCreate &&
            !lockView &&
            !customerView
          }
        />

        <ProductsToolbar
          filters={filters}
          facets={products.facets}
          total={data?.total ?? null}
          sellingSummary={ordersAccess ? (data?.selling_summary ?? null) : null}
          showSellingLevel={ordersAccess || filters.sellingLevel !== ''}
          hasFilters={products.hasFilters}
          hasSelection={selected.size > 0}
          onChange={products.setFilters}
          onReset={clearAll}
          actions={
            <>
              {!products.isPending && !products.error ? (
                <ProductsBulkActions
                  onAdd={openCreate}
                  onAddIntent={preloadRichTextEditor}
                  pageCount={products.items.length}
                  selectedCount={selectedItems.length}
                  onEditPage={() => openBulk(products.items)}
                  onEditSelected={() => openBulk(selectedItems)}
                  onPrepare={() =>
                    prefetchMany(
                      (selectedItems.length > 0 ? selectedItems : products.items).map(
                        (item) => item.id,
                      ),
                    )
                  }
                />
              ) : null}
              {/* Only the table has columns; the cards of a narrow screen do not. */}
              <div className="hidden md:block">
                <ColumnsMenu
                  config={menuConfig}
                  labelOf={(id) => PRODUCT_COLUMNS[id].label}
                  onToggle={columnChoice.toggle}
                  onMove={columnChoice.move}
                  onReset={columnChoice.reset}
                />
              </div>
            </>
          }
        />

        <ProductsSelectionNote
          selectedCount={selectedItems.length}
          onClearSelection={() => setSelected(new Set())}
        />

        <section
          aria-label="Products"
          className="border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1"
        >
          {/* Thin activity bar: results stay on screen while a refresh runs. */}
          <div
            aria-hidden="true"
            className={`bg-accent absolute inset-x-0 top-0 z-[2] h-0.5 origin-left transition-opacity duration-200 ${
              products.isFetching && !products.isPending
                ? 'animate-pulse opacity-100'
                : 'opacity-0'
            }`}
          />

          <HighlightQuery query={filters.search}>
            <ProductsList
              items={products.items}
              isPending={products.isPending}
              error={products.error}
              hasFilters={products.hasFilters}
              isStale={products.isShowingPrevious}
              onOpen={openProduct}
              onQuickView={setQuickView}
              onViewLock={openLock}
              onStatusChange={askStatusChange}
              statusPending={status.pending}
              statusErrors={status.errors}
              onDelete={askDelete}
              selected={selected}
              highlighted={updatedIds}
              onToggleSelected={toggleSelected}
              onTogglePage={togglePage}
              sort={filters.sort}
              order={filters.order}
              // A new column starts ascending; the same column flips direction.
              onSort={(sort) =>
                products.setFilters(
                  sort === filters.sort
                    ? { order: filters.order === 'asc' ? 'desc' : 'asc' }
                    : { sort, order: 'asc' },
                )
              }
              onRetry={products.retry}
              onClearFilters={products.resetFilters}
              columns={tableColumns}
            />
          </HighlightQuery>

          {data && data.total > 0 && (
            <PaginationFooter
              page={data.page}
              pageSize={filters.pageSize}
              total={data.total}
              totalPages={data.total_pages}
              onPageChange={(page) => products.setFilters({ page })}
              onPageSizeChange={(pageSize) => products.setFilters({ pageSize })}
            />
          )}
        </section>
      </div>

      {deleting && (
        <ProductDeleteDialog
          key={`delete-${deleting.id}`}
          product={deleting}
          onClose={closeDelete}
          onDone={(result, mode) => handleDeleted(deleting, result, mode)}
        />
      )}

      {statusChange && (
        <ConfirmUpdateDialog
          key={`status-${statusChange.product.id}`}
          title={`Change “${statusChange.product.title}” to ${statusLabel(statusChange.next)}?`}
          onConfirm={() => void changeStatus(statusChange.product, statusChange.next)}
          onCancel={() => setStatusChange(null)}
        />
      )}

      {quickView && !activeId && (
        <ProductQuickView
          key={`quick-view-${quickView.id}`}
          product={quickView}
          onClose={closeQuickView}
          onOpenDetails={() => openFromQuickView(quickView)}
        />
      )}
    </div>
  )
}
