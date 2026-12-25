import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { ConfirmCancelDialog } from '../../../components/ui/ConfirmCancelDialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { LayersIcon, PlusIcon } from '../../../components/ui/icons.tsx'
import { OpenTabsBar } from '../../../components/ui/OpenTabsBar.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { useAccess } from '../../../hooks/useAccess.ts'
import { readLinkedFrom } from '../../../hooks/useLinkedState.ts'
import type { CollectionDetail, CollectionListItem } from '../../../lib/api/endpoints.ts'
import { ProductDetailsView } from '../../products/index.ts'
import { CollectionCreateView } from '../components/CollectionCreateView.tsx'
import { CollectionDetailsView } from '../components/CollectionDetailsView.tsx'
import { PRIMARY_BUTTON } from '../utils/ui.ts'
import { CollectionsList } from '../components/CollectionsList.tsx'
import {
  CollectionDeleteDialog,
  type CollectionToDelete,
} from '../components/CollectionDeleteDialog.tsx'
import { CollectionsToolbar } from '../components/CollectionsToolbar.tsx'
import { ColumnsMenu } from '../../../components/ui/ColumnsMenu.tsx'
import { useCollectionColumns } from '../hooks/useCollectionColumns.ts'
import { useCollections, useCollectionShop } from '../hooks/useCollections.ts'
import { COLLECTION_COLUMNS, shownCollectionColumns } from '../utils/columns.ts'

const LIST_PATH = '/collections'
const NEW_PATH = '/collections/new'
const DRAFT_TAB = '__new__'
// Not a collection's id: the tab of a product opened from a collection's Products tab.
const LINKED_ID = '__linked-product__'
const MAX_TABS = 10
const NOTICE_MS = 10_000
const detailsPath = (id: string) => `${LIST_PATH}/${encodeURIComponent(id)}`

// From `lg` the page fills the window (`fillHeight` in navigation.ts): the table scrolls in its
// own box, and a collection's page and the Add collection form scroll inside this one.
const SCROLL_VIEW = 'relative lg:min-h-0 lg:flex-1 lg:overflow-y-auto'

interface Tab {
  id: string
  title: string | null
}

/** The product opened from a collection, remembered so its tab stays open. */
interface LinkedTab {
  id: string
  name: string | null
  /** The address it was opened from (the collection), where its Back and its X return. */
  from: string | null
}

/**
 * Collections: the list at `/collections`, **Add collection** at `/collections/new` and one
 * collection's page at `/collections/:id` (CRM id or handle) — all in this same page, like
 * Products. The list stays mounted (hidden) so coming back keeps its search, filters and page;
 * each opened collection gets a tab in the strip above. Everything follows the store picked in
 * the top bar; a new collection is made in that store (or the first connected one).
 */
export function CollectionsPage() {
  const { listShop, createShop, createShopName } = useCollectionShop()
  const collections = useCollections(listShop)
  const { canManage } = useAccess('products')
  const navigate = useNavigate()
  const { '*': splat } = useParams()
  const location = useLocation()
  const segments = splat ? splat.split('/') : []
  const first = segments[0] ? decodeURIComponent(segments[0]) : ''
  // `/collections/product/<id>`: a product opened from a collection's Products tab, shown in this
  // same page as a tab of its own (the way an order's items open a product).
  const linkedProduct =
    first === 'product' && segments[1] ? decodeURIComponent(segments[1]) || null : null
  const rawName = (location.state as { linkedName?: unknown } | null)?.linkedName
  const linkedName = typeof rawName === 'string' && rawName.trim() ? rawName.trim() : null
  const creating = first === 'new'
  const activeId = first && !creating && !linkedProduct ? first : null

  const [tabs, setTabs] = useState<Tab[]>([])
  const [formOpen, setFormOpen] = useState(creating)
  const [dirty, setDirty] = useState(false)
  const [confirmingClose, setConfirmingClose] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  // The collection a delete question is open for (from the list's bin).
  const [deleting, setDeleting] = useState<CollectionToDelete | null>(null)

  // The product's tab: what the address lacks (no router state after a reload) is taken from the
  // remembered tab of the same product. Remembering happens while rendering (React's pattern for
  // state derived from props).
  const linkedFrom = readLinkedFrom(location.state, LIST_PATH)
  const [linkedTab, setLinkedTab] = useState<LinkedTab | null>(null)
  const sameAsRemembered = !!linkedProduct && linkedTab?.id === linkedProduct
  const shownLinked: LinkedTab | null = linkedProduct
    ? {
        id: linkedProduct,
        name: linkedName ?? (sameAsRemembered ? linkedTab.name : null),
        from: linkedFrom ?? (sameAsRemembered ? linkedTab.from : null),
      }
    : linkedTab
  if (
    linkedProduct &&
    shownLinked &&
    !(
      sameAsRemembered &&
      linkedTab.name === shownLinked.name &&
      linkedTab.from === shownLinked.from
    )
  ) {
    setLinkedTab(shownLinked)
  }

  // The collection a product was opened from stays mounted (hidden) behind the product's page, so
  // Back returns to the very tab and page of products it was on.
  const [keptId, setKeptId] = useState<string | null>(null)
  if (activeId && keptId !== activeId) setKeptId(activeId)
  const mountedId =
    activeId ??
    (linkedProduct && keptId && tabs.some((tab) => tab.id === keptId) ? keptId : null)

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  // A collection opened from a bare address gets a tab too (named once it loads).
  const openTab = useCallback((id: string, title: string | null) => {
    setTabs((current) => {
      const at = current.findIndex((tab) => tab.id === id)
      if (at >= 0) {
        if (!title || current[at].title === title) return current
        return current.map((tab, index) => (index === at ? { ...tab, title } : tab))
      }
      return [...current, { id, title }].slice(-MAX_TABS)
    })
  }, [])
  // A tab is opened when the address *arrives* at a collection — not whenever its tab is missing:
  // closing a tab removes it a moment before the address leaves it, and that gap must not open it
  // again (the ✕ and Clear would do nothing). (React's "adjust state while rendering".)
  const [arrivedAt, setArrivedAt] = useState<string | null>(null)
  if (activeId !== arrivedAt) {
    setArrivedAt(activeId)
    if (activeId && !tabs.some((tab) => tab.id === activeId)) {
      setTabs((current) =>
        current.some((tab) => tab.id === activeId)
          ? current
          : [...current, { id: activeId, title: null }].slice(-MAX_TABS),
      )
    }
  }

  /** A loaded collection names its tab; it never opens one (a closed tab stays closed). */
  const nameTab = useCallback((id: string, title: string) => {
    setTabs((current) =>
      current.map((tab) =>
        tab.id === id && tab.title !== title ? { ...tab, title } : tab,
      ),
    )
  }, [])

  const formShown = formOpen || creating

  function openCollection(collection: CollectionListItem) {
    setNotice(null)
    openTab(collection.id, collection.title)
    navigate(detailsPath(collection.id))
  }

  /** Closing the product goes to the address it was opened from (the collection), or the list. */
  function leaveLinked() {
    navigate(shownLinked?.from ?? LIST_PATH, { replace: true })
  }

  /** The X on the product's tab: forget it, and leave it when it is on screen. */
  function closeLinked() {
    setLinkedTab(null)
    if (linkedProduct) leaveLinked()
  }

  /** The product's tab, picked while another page of this strip is showing. */
  function showLinked(tab: LinkedTab) {
    navigate(`${LIST_PATH}/product/${encodeURIComponent(tab.id)}`, {
      state: { linkedName: tab.name ?? undefined, from: tab.from ?? undefined },
    })
  }

  function closeTab(id: string) {
    const index = tabs.findIndex((tab) => tab.id === id)
    const neighbour = tabs[index + 1] ?? tabs[index - 1]
    setTabs((current) => current.filter((tab) => tab.id !== id))
    if (id === activeId) navigate(neighbour ? detailsPath(neighbour.id) : LIST_PATH)
  }

  /**
   * A collection was deleted (from the list's bin or its own page): its tab closes, its page —
   * when it is on screen — gives way to the list, and the backend's message is shown.
   */
  function handleDeleted(id: string, message: string) {
    setDeleting(null)
    setTabs((current) => current.filter((tab) => tab.id !== id))
    if (activeId === id || mountedId === id) navigate(LIST_PATH)
    setNotice(message)
  }

  const closeForm = useCallback(() => {
    setConfirmingClose(false)
    setFormOpen(false)
    setDirty(false)
    navigate(LIST_PATH)
  }, [navigate])

  /** Back / Cancel / the tab's ✕: ask first when something was typed. */
  const requestClose = useCallback(() => {
    if (dirty) setConfirmingClose(true)
    else closeForm()
  }, [dirty, closeForm])

  function handleCreated(message: string, collection: CollectionDetail) {
    setFormOpen(false)
    setDirty(false)
    setNotice(message)
    openTab(collection.id, collection.title)
    navigate(detailsPath(collection.id))
  }

  // Which columns the table shows (the Columns menu), remembered on this browser.
  const columnChoice = useCollectionColumns()
  const addButton = canManage ? (
    <button
      type="button"
      onClick={() => {
        setNotice(null)
        setFormOpen(true)
        navigate(NEW_PATH)
      }}
      className={PRIMARY_BUTTON}
    >
      <PlusIcon width={16} height={16} />
      Add collection
    </button>
  ) : null

  const data = collections.data

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <OpenTabsBar
        tabs={[
          ...tabs.map((tab) => ({
            id: tab.id,
            label: tab.title ?? 'Collection',
            title: tab.title ?? undefined,
          })),
          ...(shownLinked
            ? [
                {
                  id: LINKED_ID,
                  label: shownLinked.name ?? 'Product',
                  kind: 'Product',
                  title: shownLinked.name ?? undefined,
                },
              ]
            : []),
          ...(formShown ? [{ id: DRAFT_TAB, label: 'New collection' }] : []),
        ]}
        activeId={linkedProduct ? LINKED_ID : creating ? DRAFT_TAB : activeId}
        navLabel="Open collections"
        listLabel="All Collections"
        kind="Collection"
        historyLabel="Opened collections"
        icon={LayersIcon}
        onShowList={() => navigate(LIST_PATH)}
        onSelect={(id) => {
          if (id === LINKED_ID) {
            if (linkedTab && !linkedProduct) showLinked(linkedTab)
          } else navigate(id === DRAFT_TAB ? NEW_PATH : detailsPath(id))
        }}
        onClose={(id) =>
          id === DRAFT_TAB
            ? requestClose()
            : id === LINKED_ID
              ? closeLinked()
              : closeTab(id)
        }
        onClear={() => {
          setTabs([])
          setLinkedTab(null)
          if (activeId || linkedProduct) navigate(LIST_PATH)
          if (formShown) requestClose()
        }}
      />

      {notice && <FormMessage tone="success">{notice}</FormMessage>}

      {mountedId && (
        <div className={activeId ? `${SCROLL_VIEW} flex flex-col` : 'hidden'}>
          <CollectionDetailsView
            key={mountedId}
            id={mountedId}
            shop={listShop}
            onBack={() => navigate(LIST_PATH)}
            onLoaded={(collection) => nameTab(mountedId, collection.title)}
            onDeleted={(message) => handleDeleted(mountedId, message)}
          />
        </div>
      )}

      {/* A product opened from a collection's Products tab: its own page, like a product's. */}
      {linkedProduct && (
        <div className={SCROLL_VIEW}>
          <ProductDetailsView
            key={`product-${linkedProduct}`}
            id={linkedProduct}
            backLabel={
              shownLinked?.from && shownLinked.from !== LIST_PATH
                ? 'Back to collection'
                : 'Back to list'
            }
            onBack={leaveLinked}
          />
        </div>
      )}

      {/* The form stays mounted (hidden) with what was typed while the list or a collection shows. */}
      {formShown && canManage && (
        <div className={creating ? SCROLL_VIEW : 'hidden'}>
          <CollectionCreateView
            shop={createShop}
            shopName={createShopName}
            onBack={requestClose}
            onCreated={handleCreated}
            onDirtyChange={setDirty}
          />
        </div>
      )}

      <div
        className={
          activeId || creating || linkedProduct
            ? 'hidden'
            : 'flex flex-col gap-4 lg:min-h-0 lg:flex-1'
        }
      >
        <HeaderRefresh
          visible={!activeId && !creating && !linkedProduct}
          refreshing={collections.isFetching}
          onRefresh={collections.retry}
        />

        <CollectionsToolbar
          filters={collections.filters}
          hasFilters={collections.hasFilters}
          onChange={collections.setFilters}
          onReset={collections.resetFilters}
          actions={
            <>
              {addButton}
              {/* Only the table has columns; the cards of a narrow screen do not. */}
              <div className="hidden md:block">
                <ColumnsMenu
                  config={columnChoice.config}
                  labelOf={(id) => COLLECTION_COLUMNS[id].label}
                  onToggle={columnChoice.toggle}
                  onMove={columnChoice.move}
                  onReset={columnChoice.reset}
                />
              </div>
            </>
          }
        />

        <section
          aria-label="Collections"
          className="border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1"
        >
          <div
            aria-hidden="true"
            className={`bg-accent absolute inset-x-0 top-0 z-[2] h-0.5 origin-left transition-opacity duration-200 ${
              collections.isFetching && !collections.isPending
                ? 'animate-pulse opacity-100'
                : 'opacity-0'
            }`}
          />

          <HighlightQuery query={collections.filters.search}>
            <CollectionsList
              items={collections.items}
              isPending={collections.isPending}
              error={collections.error}
              hasFilters={collections.hasFilters}
              isStale={collections.isShowingPrevious}
              columns={shownCollectionColumns(columnChoice.config, listShop === '')}
              sort={collections.filters.sort}
              order={collections.filters.order}
              // A new column starts ascending; the same column flips the direction.
              onSort={(sort) =>
                collections.setFilters(
                  sort === collections.filters.sort
                    ? { order: collections.filters.order === 'asc' ? 'desc' : 'asc' }
                    : { sort, order: 'asc' },
                )
              }
              onOpen={openCollection}
              onDelete={
                canManage
                  ? (collection) =>
                      setDeleting({
                        id: collection.id,
                        title: collection.title,
                        shop: collection.shop?.key ?? (listShop || null),
                        productsCount: collection.products_count ?? null,
                      })
                  : undefined
              }
              onRetry={collections.retry}
              onClearFilters={collections.resetFilters}
              emptyAction={addButton}
            />
          </HighlightQuery>

          {data && data.total > 0 && (
            <PaginationFooter
              page={data.page}
              pageSize={collections.filters.pageSize}
              total={data.total}
              totalPages={data.total_pages}
              onPageChange={(page) => collections.setFilters({ page })}
              onPageSizeChange={(pageSize) => collections.setFilters({ pageSize })}
            />
          )}
        </section>
      </div>

      {deleting && (
        <CollectionDeleteDialog
          collection={deleting}
          onClose={() => setDeleting(null)}
          onDone={(message) => handleDeleted(deleting.id, message)}
        />
      )}

      {confirmingClose && (
        <ConfirmCancelDialog
          lose="what you entered for the new collection"
          onConfirm={closeForm}
          onKeep={() => setConfirmingClose(false)}
        />
      )}
    </div>
  )
}
