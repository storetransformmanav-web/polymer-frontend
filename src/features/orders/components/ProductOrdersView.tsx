import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useAppDispatch } from '../../../app/store/hooks.ts'
import { fetchOrderDetails } from '../../../app/store/ordersSlice.ts'
import { ArrowLeftIcon, CalendarIcon, OrdersIcon } from '../../../components/ui/icons.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import {
  api,
  type OrderListItem,
  type OrderListParams,
  type OrderSort,
} from '../../../lib/api/endpoints.ts'
import { useOrderColumns } from '../hooks/useOrderColumns.ts'
import { orderRef } from '../utils/format.ts'
import { OrderDetailsView } from './OrderDetailsView.tsx'
import { OrdersList } from './OrdersList.tsx'

/** Which orders to list: one product's, in a period (the dates as the API takes them). */
export interface ProductOrdersTarget {
  productId: string
  /** The product's name, for the heading. */
  title: string
  from?: string
  to?: string
  /** `false` hides cancelled orders, `true` shows only those; left out, both are listed. */
  cancelled?: boolean
  /** One store's key; left out, every store. */
  shop?: string
}

/**
 * The orders that contain one product, listed **in place** — inside whatever page draws it, with no
 * change of address — and an order's details open in the same place, with a way back to the list
 * and a way back to the page. It asks `GET /orders` with the product, the dates and the cancelled
 * choice it is given (the page's own list and filters are not touched), and uses the same table
 * and columns as the Orders page.
 */
export function ProductOrdersView({
  target,
  onBack,
  backLabel = 'Back',
}: {
  target: ProductOrdersTarget
  onBack: () => void
  backLabel?: string
}) {
  const dispatch = useAppDispatch()
  const columnChoice = useOrderColumns()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [sort, setSort] = useState<OrderSort>('created_at')
  const [order, setOrder] = useState<'asc' | 'desc'>('desc')
  const [open, setOpen] = useState<{ ref: string; shop: string | null } | null>(null)

  const params: OrderListParams = {
    product_id: target.productId,
    sort,
    order,
    page,
    page_size: pageSize,
    ...(target.from ? { from: target.from } : {}),
    ...(target.to ? { to: target.to } : {}),
    ...(target.cancelled !== undefined ? { cancelled: target.cancelled } : {}),
    ...(target.shop ? { shop: target.shop } : {}),
  }
  const query = useQuery({
    queryKey: ['product-orders', params],
    queryFn: () => api.orders.list(params),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  })
  const data = query.data

  function openOrder(item: OrderListItem) {
    setOpen({ ref: orderRef(item), shop: item.shop?.key ?? target.shop ?? null })
  }

  return (
    <div className="flex flex-col gap-3 lg:min-h-0 lg:flex-1">
      {/* The list stays mounted (page, sorting) while an order is open. */}
      <article
        className={`border-border bg-bg flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1 ${
          open ? 'hidden' : 'flex'
        }`}
      >
        <header className="border-border flex flex-wrap items-center gap-3 border-b px-4 py-3">
          <span className="bg-accent-tint text-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
            <OrdersIcon width={20} height={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              className="text-text m-0 truncate text-[1.05rem] font-bold"
              title={target.title}
            >
              Orders · {target.title}
            </h2>
            <p className="text-text-muted m-0 flex flex-wrap items-center gap-x-3 text-[0.8rem]">
              {data && (
                <span>
                  {data.total.toLocaleString('en-GB')}{' '}
                  {data.total === 1 ? 'order' : 'orders'}
                </span>
              )}
              {(target.from || target.to) && (
                <span className="inline-flex items-center gap-1">
                  <CalendarIcon width={13} height={13} />
                  {[target.from, target.to].filter(Boolean).join(' – ')}
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="border-border bg-bg text-text hover:border-accent inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-[0.85rem] font-semibold transition-colors"
          >
            <ArrowLeftIcon width={16} height={16} />
            {backLabel}
          </button>
        </header>

        <OrdersList
          items={data?.items ?? []}
          isPending={query.isPending}
          error={query.isError && !data ? toUserMessage(query.error) : null}
          hasFilters={false}
          isStale={query.isPlaceholderData}
          onOpen={openOrder}
          onPrefetch={(item) =>
            void dispatch(
              fetchOrderDetails({
                ref: orderRef(item),
                shop: item.shop?.key ?? target.shop ?? null,
              }),
            )
          }
          onRetry={() => void query.refetch()}
          onClearFilters={() => undefined}
          columns={columnChoice.columns}
          sort={sort}
          order={order}
          onSort={(next) => {
            setPage(1)
            if (next === sort) setOrder(order === 'asc' ? 'desc' : 'asc')
            else {
              setSort(next)
              setOrder('desc')
            }
          }}
        />

        {data && data.total > 0 && (
          <PaginationFooter
            page={data.page}
            pageSize={pageSize}
            total={data.total}
            totalPages={data.total_pages}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        )}
      </article>

      {open && (
        <div className="relative flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-hidden">
          <OrderDetailsView
            key={`${open.shop ?? ''}|${open.ref}`}
            reference={open.ref}
            shop={open.shop}
            onBack={() => setOpen(null)}
            backLabel="Back to orders"
          />
        </div>
      )}
    </div>
  )
}
