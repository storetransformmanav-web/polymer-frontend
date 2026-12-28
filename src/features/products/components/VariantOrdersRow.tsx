import { Link } from 'react-router-dom'
import { formatDayShort } from '../../../lib/salesFormat.ts'
import { useVariantOrders, VARIANT_ORDERS_LIMIT } from '../hooks/useVariantOrders.ts'

const SUB_TH =
  'text-text-muted px-3 py-1.5 text-left text-[0.68rem] font-bold tracking-wide uppercase'
const SUB_TD = 'border-border border-t px-3 py-1.5 text-[0.8rem]'

/** A date or date-time from the API as "14 Dec 2026"; anything else as it is. */
function day(value: string) {
  const match = /^\d{4}-\d{2}-\d{2}/.exec(value)
  return match ? formatDayShort(match[0]) : value || '—'
}

/**
 * The accordion under a "Sales by variant" row: that variant's orders (Order, Date,
 * Customer). Mounted only while the row is open, so nothing is asked before.
 */
export function VariantOrdersRow({
  productId,
  variantId,
  shop,
  period,
  colSpan,
}: {
  productId: string
  variantId: string
  shop?: string
  period: { date_from: string; date_to: string }
  colSpan: number
}) {
  const { result, isLoading, error, retry } = useVariantOrders(
    productId,
    variantId,
    shop,
    period,
  )
  return (
    <tr>
      <td colSpan={colSpan} className="bg-accent-tint/30 border-border border-b p-0">
        {error ? (
          <div role="alert" className="flex items-center gap-3 px-4 py-3 text-[0.8rem]">
            <span className="text-text">{error}</span>
            <button
              type="button"
              onClick={retry}
              className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-3 py-1 font-semibold"
            >
              Try again
            </button>
          </div>
        ) : isLoading || !result ? (
          <p role="status" className="text-text-muted m-0 px-4 py-3 text-[0.8rem]">
            Loading orders…
          </p>
        ) : result.orders.length === 0 ? (
          <p className="text-text-muted m-0 px-4 py-3 text-[0.8rem]">
            No orders for this variant in this period.
          </p>
        ) : (
          <>
            <table className="w-full border-separate border-spacing-0">
              <thead>
                <tr>
                  <th scope="col" className={SUB_TH}>
                    Order
                  </th>
                  <th scope="col" className={SUB_TH}>
                    Date
                  </th>
                  <th scope="col" className={SUB_TH}>
                    Customer
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.orders.map((order, index) => {
                  const ref = order.number || order.orderId
                  return (
                    <tr key={`${ref}-${index}`}>
                      <td className={`${SUB_TD} font-bold`}>
                        {ref ? (
                          <Link
                            to={`/orders/${encodeURIComponent(ref)}${
                              shop ? `?shop=${encodeURIComponent(shop)}` : ''
                            }`}
                            className="text-text hover:text-accent hover:underline"
                          >
                            {order.number ? `#${order.number}` : 'View order'}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className={SUB_TD}>{day(order.date)}</td>
                      <td className={SUB_TD}>
                        {order.customerId ? (
                          <Link
                            to={`/customers/${encodeURIComponent(order.customerId)}`}
                            className="text-text hover:text-accent hover:underline"
                          >
                            {order.customer || 'Customer'}
                          </Link>
                        ) : (
                          order.customer || '—'
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {result.total > result.orders.length && (
              <p className="text-text-muted border-border m-0 border-t px-4 py-2 text-[0.72rem]">
                Showing the first {VARIANT_ORDERS_LIMIT} of {result.total} orders. See
                “Every order with this product” below for all of them.
              </p>
            )}
          </>
        )}
      </td>
    </tr>
  )
}
