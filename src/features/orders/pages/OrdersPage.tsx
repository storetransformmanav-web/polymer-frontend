import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { HighlightQuery } from '../../../components/ui/Highlight.tsx'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CustomerDetailsView } from '../../customers/index.ts'
import { readLinkedFrom } from '../../../hooks/useLinkedState.ts'
import { ProductDetailsView } from '../../products/index.ts'
import { ColumnsMenu } from '../../../components/ui/ColumnsMenu.tsx'
import { ConfirmCancelDialog } from '../../../components/ui/ConfirmCancelDialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { PlusIcon } from '../../../components/ui/icons.tsx'
import type { OrderCreateResult, OrderListItem } from '../../../lib/api/endpoints.ts'
import { useAccess } from '../../../hooks/useAccess.ts'
import { OrderCreateView } from '../components/create/OrderCreateView.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { OrderDetailsView } from '../components/OrderDetailsView.tsx'
import { OrderTabsBar } from '../components/OrderTabsBar.tsx'
import { OrdersExport } from '../components/OrdersExport.tsx'
import { OrdersKpis } from '../components/OrdersKpis.tsx'
import { OrdersList } from '../components/OrdersList.tsx'
import { OrderStatusDialog } from '../components/OrderStatusDialog.tsx'
import { OrdersToolbar } from '../components/OrdersToolbar.tsx'
import { orderDetailsKey } from '../../../app/store/ordersSlice.ts'
import { useOrderColumns } from '../hooks/useOrderColumns.ts'
import { useOrders } from '../hooks/useOrders.ts'
import { useOrderTabs } from '../hooks/useOrderTabs.ts'
import { ORDER_COLUMNS } from '../utils/columns.ts'
import {
  type LinkedKind,
  linkDay,
  orderCustomer,
  orderLabel,
  orderPath,
  orderPathFor,
  orderRef,
} from '../utils/format.ts'
import type { StatusField } from '../utils/statusChange.ts'
import { describeStatusFilters } from '../utils/statusFilter.ts'

const LIST_PATH = '/orders'
// The "Add order" form is a tab of its own, at /orders/new (no order is called that).
const CREATE_PATH = `${LIST_PATH}/new`
/** How long the "order created" line stays. */
const NOTICE_MS = 10_000

/**
 * Orders: the list at `/orders`, and one order's details at `/orders/:number` (with
 * `?shop=<store>` when the store is known) — both rendered here, in the same page. The
 * list stays mounted (just hidden) while an order is open, so coming back keeps your
 * filters and page. Data comes from the Redux cache (see ordersSlice.ts), which makes
 * moving between pages, tabs and orders feel instant.
 *
 * Like the products page, a strip of opened orders sits on top ("All Orders" + one tab per
 * order you opened, with Clear). Laid out like the order-management design: the figures,
 * the search row, then the table. From `lg` up it fills the height of the main area (the page itself does not
 * scroll): the table scrolls inside its own box, under a sticky header, with the paging
 * fixed beneath it; an open order scrolls in the same space.
 */
export function OrdersPage() {
  const orders = useOrders()
  const queryClient = useQueryClient()
  const tabs = useOrderTabs()
  const navigate = useNavigate()
  const location = useLocation()
  const { '*': splat } = useParams()
  const [search] = useSearchParams()
  const { filters, data } = orders
  // Which columns the table shows (the Columns menu), remembered on this browser.
  const columnChoice = useOrderColumns()
  // A status chosen in a row, waiting for "Yes, update", and what the backend said afterwards.
  const canManage = useAccess('orders').canManage
  const [statusChange, setStatusChange] = useState<{
    order: OrderListItem
    field: StatusField
    value: string
  } | null>(null)
  const [statusNotice, setStatusNotice] = useState('')

  // `/orders/<number>[/…]` → the order's number; `/orders/new` → the Add order form; `/orders`
  // → null (the list).
  const segments = splat ? splat.split('/') : []
  const first = segments[0] ? decodeURIComponent(segments[0]) || null : null
  // `/orders/customer/<id>` and `/orders/product/<id>`: a customer's or a product's details,
  // opened from an order and shown in this same page, as a tab of their own.
  const linkedId = segments[1] ? decodeURIComponent(segments[1]) || null : null
  const linked: { kind: LinkedKind; id: string } | null =
    (first === 'customer' || first === 'product') && linkedId
      ? { kind: first, id: linkedId }
      : null
  const rawName = (location.state as { linkedName?: unknown } | null)?.linkedName
  const linkedName = typeof rawName === 'string' && rawName.trim() ? rawName.trim() : null
  const creatingRoute = first === 'new'
  const activeRef = creatingRoute || linked ? null : first
  const activeShop = search.get('shop')

  // A link from Analytics (`/orders?product_id=…&from=…&to=…&cancelled=false`) opens the list
  // already narrowed to that product's orders; the address is then tidied so a later Clear All
  // is not undone by it.
  const productLink = search.get('product_id')
  const { setFilters } = orders
  const appliedLink = useRef<string | null>(null)
  const linkKey = location.search
  useEffect(() => {
    if (!productLink || splat || appliedLink.current === linkKey) return
    appliedLink.current = linkKey
    setFilters({
      productId: productLink,
      from: linkDay(search.get('from')),
      to: linkDay(search.get('to')),
      cancelled: search.get('cancelled') === 'false' ? 'no' : '',
    })
    navigate(location.pathname, { replace: true })
  }, [productLink, splat, linkKey, search, setFilters, navigate, location.pathname])
  const activeId = activeRef ? orderDetailsKey(activeRef, activeShop) : null

  // The "Add order" form is open (as a tab), and whether it holds anything typed. It stays
  // mounted, with what was typed, while another tab shows.
  // /orders/new opened directly (a reload, a link) starts the form too.
  const [openedCreate, setCreating] = useState(creatingRoute)
  const creating = openedCreate || creatingRoute
  const [createDirty, setCreateDirty] = useState(false)
  const showCreate = creatingRoute
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  // Another tab: the form (if open) stays mounted behind it, with what was typed.
  function leaveTo(path: string) {
    if (creating) setCreating(true)
    navigate(path)
  }

  function openCreate() {
    setNotice(null)
    setCreating(true)
    navigate(CREATE_PATH)
  }

  // Closes the form for good (created, backed out of, or its tab closed).
  function closeCreate() {
    setCreating(false)
    setCreateDirty(false)
    if (creatingRoute) navigate(LIST_PATH)
  }

  // Asks before throwing away what was typed; `then` runs once the form is closed.
  const [discardAsk, setDiscardAsk] = useState<{ then?: () => void } | null>(null)
  function discardCreate(then?: () => void) {
    if (createDirty) {
      setDiscardAsk({ then })
      return
    }
    closeCreate()
    then?.()
  }

  // The store made the order: say so, and open it (in its own tab) when the answer names it.
  function handleCreated(result: OrderCreateResult, shop: string) {
    setCreating(false)
    setCreateDirty(false)
    const ref =
      result.order_number != null ? String(result.order_number) : (result.id ?? null)
    const label = result.name ?? (ref ? `#${ref}` : 'The order')
    setNotice(result.message || `Order ${label} was created.`)
    if (!ref) {
      navigate(LIST_PATH)
      return
    }
    const storeKey = result.shop ?? shop
    tabs.openTab({
      ref,
      shop: storeKey,
      label: result.order_number != null ? String(result.order_number) : label,
    })
    navigate(orderPathFor(ref, storeKey))
  }

  // Closing a customer's or product's page goes to the address it was opened from (the order,
  // or the list) — never "back in history", which may be another page.
  function leaveLinked() {
    navigate(readLinkedFrom(location.state, LIST_PATH) ?? LIST_PATH, { replace: true })
  }

  function closeTab(id: string) {
    const index = tabs.tabs.findIndex((tab) => tab.id === id)
    const neighbour = tabs.tabs[index + 1] ?? tabs.tabs[index - 1]
    tabs.closeTab(id)
    if (id === activeId) {
      navigate(neighbour ? orderPathFor(neighbour.ref, neighbour.shop) : LIST_PATH)
    }
  }

  function clearTabs() {
    const clear = () => {
      tabs.clearTabs()
      if (activeId) navigate(LIST_PATH)
    }
    if (creating) discardCreate(clear)
    else clear()
  }

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      {/* The figures sit at the very top, above the strip of open orders. They belong to the
          list, so an open order, the Add order form or a linked page takes their place (kept
          mounted, only hidden). */}
      <div className={activeRef || creatingRoute || linked ? 'hidden' : undefined}>
        <OrdersKpis filters={filters} onChange={orders.setFilters} />
      </div>

      <OrderTabsBar
        tabs={tabs.tabs}
        activeId={activeId}
        draft={creating ? { active: creatingRoute } : null}
        onSelectDraft={() => navigate(CREATE_PATH)}
        onCloseDraft={() => discardCreate()}
        linked={
          linked
            ? {
                kind: linked.kind === 'customer' ? 'Customer' : 'Product',
                label:
                  linkedName ?? (linked.kind === 'customer' ? 'Customer' : 'Product'),
              }
            : null
        }
        onCloseLinked={leaveLinked}
        onShowList={() => leaveTo(LIST_PATH)}
        onSelect={(id) => {
          const tab = tabs.tabs.find((candidate) => candidate.id === id)
          if (tab) leaveTo(orderPathFor(tab.ref, tab.shop))
        }}
        onClose={closeTab}
        onClear={clearTabs}
      />

      {notice && !showCreate && <FormMessage tone="success">{notice}</FormMessage>}

      {creating && (
        <div
          className={
            showCreate
              ? 'relative flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-hidden'
              : 'hidden'
          }
        >
          <OrderCreateView
            key="create-order"
            onBack={closeCreate}
            onCreated={handleCreated}
            onDirtyChange={setCreateDirty}
          />
        </div>
      )}

      {discardAsk && (
        <ConfirmCancelDialog
          title="Discard this new order?"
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

      {activeRef && (
        // From `lg` the order fills the window and does not scroll as a whole: its header and tabs
        // stay put and the tab's content scrolls inside its own box (see OrderDetailsView).
        <div className="relative flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-hidden">
          <OrderDetailsView
            key={`${activeShop ?? ''}|${activeRef}`}
            reference={activeRef}
            shop={activeShop}
            onBack={() => navigate(LIST_PATH)}
          />
        </div>
      )}

      {linked && (
        <div className="relative lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {linked.kind === 'customer' ? (
            <CustomerDetailsView
              key={`customer-${linked.id}`}
              id={linked.id}
              backLabel="Back"
              onBack={leaveLinked}
            />
          ) : (
            <ProductDetailsView
              key={`product-${linked.id}`}
              id={linked.id}
              onBack={leaveLinked}
            />
          )}
        </div>
      )}

      {/* Kept mounted but hidden while an order is open (display: none also removes it
          from tab order and screen readers). */}
      <div
        className={
          activeRef || creatingRoute || linked
            ? 'hidden'
            : 'flex flex-col gap-4 lg:min-h-0 lg:flex-1'
        }
      >
        <OrdersToolbar
          // Add order, then the Columns menu (only the table has columns; the cards of a narrow
          // screen do not).
          actions={
            <>
              <button
                type="button"
                onClick={openCreate}
                className="bg-accent text-accent-contrast hover:bg-accent-hover inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border-none px-3.5 text-[0.82rem] font-semibold shadow-sm transition-colors"
              >
                <PlusIcon width={16} height={16} />
                Add order
              </button>
              <div className="hidden lg:block">
                <ColumnsMenu
                  config={columnChoice.config}
                  labelOf={(id) => ORDER_COLUMNS[id].label}
                  onToggle={columnChoice.toggle}
                  onMove={columnChoice.move}
                  onReset={columnChoice.reset}
                />
              </div>
            </>
          }
          filters={filters}
          facets={orders.facets}
          total={data?.total ?? null}
          hasFilters={orders.hasFilters}
          onChange={orders.setFilters}
          onReset={orders.resetFilters}
        />

        {/* Refresh sits in the top bar, right of the clock: it asks for the list again, and the
            figures that go with it — nothing reloads. */}
        <HeaderRefresh
          visible={!activeRef && !creatingRoute && !linked}
          refreshing={orders.isFetching}
          onRefresh={() => {
            orders.retry()
            void queryClient.invalidateQueries({ queryKey: ['order-summary'] })
          }}
        />

        {/* The Export button sits in the top bar; it only shows while the list is on screen. */}
        <OrdersExport
          items={orders.items}
          filters={filters}
          total={data?.total ?? 0}
          visible={!activeRef && !creatingRoute && !linked}
        />

        <section
          aria-label="Orders"
          className="border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1"
        >
          {/* Thin activity bar: results stay on screen while a refresh runs. */}
          <div
            aria-hidden="true"
            className={`bg-accent absolute inset-x-0 top-0 z-[2] h-0.5 origin-left transition-opacity duration-200 ${
              orders.isFetching && !orders.isPending
                ? 'animate-pulse opacity-100'
                : 'opacity-0'
            }`}
          />

          {orders.mismatched > 0 && (
            <p role="status" className="bg-warning-bg text-text px-3 py-2 text-[0.8rem]">
              {orders.mismatched} {orders.mismatched === 1 ? 'order' : 'orders'} on this
              page did not match the chosen filter ({describeStatusFilters(filters)}) and{' '}
              {orders.mismatched === 1 ? 'is' : 'are'} hidden. The server sent them, so
              its totals and page count still include them.
            </p>
          )}

          {statusNotice && (
            <div className="px-3 pt-3">
              <FormMessage tone="success">{statusNotice}</FormMessage>
            </div>
          )}

          <HighlightQuery query={filters.search}>
            <OrdersList
              items={orders.items}
              isPending={orders.isPending}
              error={orders.error}
              hasFilters={orders.hasFilters}
              isStale={orders.isShowingPrevious}
              onOpen={(order) => {
                const customer = orderCustomer(order)
                tabs.openTab({
                  ref: orderRef(order),
                  shop: order.shop?.key,
                  label: orderLabel(order),
                  title: customer ? customer.name : null,
                })
                navigate(orderPath(order))
              }}
              onStatusChange={
                canManage
                  ? (order, field, value) => {
                      setStatusNotice('')
                      setStatusChange({ order, field, value })
                    }
                  : undefined
              }
              onRetry={orders.retry}
              onClearFilters={orders.resetFilters}
              columns={columnChoice.columns}
              sort={filters.sort}
              order={filters.order}
              onSort={(sort) =>
                orders.setFilters(
                  sort === filters.sort
                    ? { order: filters.order === 'asc' ? 'desc' : 'asc' }
                    : { sort, order: 'asc' },
                )
              }
            />
          </HighlightQuery>

          {statusChange && (
            <OrderStatusDialog
              {...statusChange}
              onClose={() => setStatusChange(null)}
              onDone={(message) => {
                setStatusChange(null)
                setStatusNotice(message)
              }}
            />
          )}

          {data && data.total > 0 && (
            <PaginationFooter
              page={data.page}
              pageSize={filters.pageSize}
              total={data.total}
              totalPages={data.total_pages}
              onPageChange={(page) => orders.setFilters({ page })}
              onPageSizeChange={(pageSize) => orders.setFilters({ pageSize })}
            />
          )}
        </section>
      </div>
    </div>
  )
}
