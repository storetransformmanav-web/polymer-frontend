import { Link } from 'react-router-dom'
import { Highlight } from '../../../components/ui/Highlight.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import type { ProductSales } from '../../../lib/api/productSales.ts'
import { formatPrice } from '../../../lib/format.ts'
import { formatCount, formatDayShort } from '../../../lib/salesFormat.ts'
import { useProductSalesOrders } from '../hooks/useProductSalesOrders.ts'
import { TableSearch } from './TableSearch.tsx'

const TH =
  'bg-table-head border-border-strong text-text border-b px-3 py-2.5 text-[0.7rem] font-bold tracking-wide uppercase'
const TD = 'border-border border-b px-3 py-2.5 text-[0.82rem]'
const NUMBER = `${TD} text-right tabular-nums`
const HEADINGS = ['Order', 'Date', 'Customer', 'Variant', 'Quantity', 'Revenue']
const NOTE =
  'border-border text-text-muted m-0 border-t px-4 py-10 text-center text-[0.85rem]'

/** A date or date-time from the API as "14 Dec 2026"; anything else as it is. */
function day(value: string) {
  const match = /^\d{4}-\d{2}-\d{2}/.exec(value)
  return match ? formatDayShort(match[0]) : value || '—'
}

/** **Every order with this product** (`GET /products/{id}/sales/orders`), by variant. */
export function ProductSalesOrders({
  sales,
  shop,
}: {
  sales: ProductSales
  shop?: string
}) {
  const list = useProductSalesOrders(sales.product_id, shop, sales.period)
  const { result } = list
  const variants = sales.variants.filter((variant) => variant.id)

  return (
    <section
      aria-label="Every order with this product"
      aria-busy={list.isFetching}
      className="border-border bg-bg min-w-0 overflow-hidden rounded-[14px] border shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <h2 className="text-text m-0 text-[0.95rem] font-bold">
          Every order with this product
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <TableSearch
            label="Search orders"
            value={list.search}
            onChange={list.setSearch}
          />
          <SelectField
            id="product-sales-variant"
            label="Variant"
            inline
            value={list.variantId}
            options={[
              { value: '', label: 'All variants' },
              ...variants.map((variant) => ({
                value: variant.id,
                label: variant.title || variant.sku || variant.id,
              })),
            ]}
            onChange={list.setVariant}
          />
        </div>
      </div>

      {list.error ? (
        <div role="alert" className={NOTE}>
          <p className="m-0 mb-3">{list.error}</p>
          <button
            type="button"
            onClick={list.retry}
            className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold"
          >
            Try again
          </button>
        </div>
      ) : !result ? (
        <p role="status" className={NOTE}>
          {list.search.trim() ? 'Searching orders…' : 'Loading orders…'}
        </p>
      ) : result.orders.length === 0 ? (
        <p className={NOTE}>
          {list.search.trim()
            ? 'No orders match your search.'
            : 'No orders with this product in this period.'}
        </p>
      ) : (
        <>
          <div className="max-h-[26rem] overflow-auto">
            <table className="w-full min-w-[40rem] border-separate border-spacing-0">
              <thead className="sticky top-0">
                <tr>
                  {HEADINGS.map((heading, index) => (
                    <th
                      key={heading}
                      scope="col"
                      className={`${TH} ${index > 3 ? 'text-right' : 'text-left'}`}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.orders.map((order, index) => {
                  const ref = order.number || order.orderId
                  return (
                    <tr key={`${ref}-${index}`} className="hover:bg-accent-tint/60">
                      <td className={`${TD} font-bold`}>
                        {ref ? (
                          <Link
                            to={`/orders/${encodeURIComponent(ref)}${
                              shop ? `?shop=${encodeURIComponent(shop)}` : ''
                            }`}
                            className="text-text hover:text-accent hover:underline"
                          >
                            <Highlight
                              text={order.number ? `#${order.number}` : 'View order'}
                              query={list.search.replaceAll('#', '')}
                            />
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className={TD}>{day(order.date)}</td>
                      <td className={TD}>
                        {order.customerId ? (
                          <Link
                            to={`/customers/${encodeURIComponent(order.customerId)}`}
                            className="text-text hover:text-accent hover:underline"
                          >
                            <Highlight
                              text={order.customer || 'Customer'}
                              query={list.search}
                            />
                          </Link>
                        ) : (
                          <Highlight text={order.customer || '—'} query={list.search} />
                        )}
                      </td>
                      <td className={TD}>
                        <Highlight
                          text={order.sku || order.variant || '—'}
                          query={list.search}
                        />
                      </td>
                      <td className={NUMBER}>{formatCount(order.quantity)}</td>
                      <td className={NUMBER}>
                        {order.revenue === null
                          ? '—'
                          : formatPrice(
                              order.revenue,
                              order.currency ||
                                result.currency ||
                                sales.currency ||
                                'GBP',
                            )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {list.capped && (
            <p className="border-border text-text-muted m-0 border-t px-4 py-2 text-[0.75rem]">
              Only the first 2,000 orders were searched. Choose a shorter period to search
              the rest.
            </p>
          )}
          <PaginationFooter
            compact
            page={list.page}
            pageSize={list.pageSize}
            total={result.total}
            totalPages={result.totalPages}
            onPageChange={list.setPage}
            onPageSizeChange={list.setPageSize}
          />
        </>
      )}
    </section>
  )
}
